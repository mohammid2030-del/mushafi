# Compares the app's Mushaf (pages.js + fonts/p*.woff2) with the official QUL files:
#   KFGQPC V2 layout (qpc-v2-15-lines.db), QPC V2 glyph word-by-word (qpc-v2.json), QPC V2 font (p1..p604.woff2).
# Read-only: it never changes the app's data or the QUL files.
# usage: python qul_compare.py LAYOUT.db GLYPHS.json FONT_DIR [--widths] > report.md
#   --widths  also measures every line with the page font (needs playwright + chromium) to find lines
#             that are wider or narrower than the rest of their page, i.e. a word on the wrong line.
import collections, difflib, hashlib, json, os, sqlite3, statistics, sys
from mushaf_data import app_pages, app_chapters, app_page_fonts, app_lines

LAYOUT, GLYPHS, FONTS = sys.argv[1:4]
WIDTHS = '--widths' in sys.argv
P = app_pages()
vc = {c['id']: c['verses_count'] for c in app_chapters()}
G = json.load(open(GLYPHS, encoding='utf-8'))
W = {int(v['id']): (v['text'], f"{int(v['surah'])}:{int(v['ayah'])}", int(v['word'])) for v in G.values()}
ids = sorted(W)
db = sqlite3.connect(f'file:{LAYOUT}?mode=ro', uri=True)
info = db.execute('select name, number_of_pages, lines_per_page, font_name from info').fetchone()
rows = db.execute('select page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number '
                  'from pages order by page_number, line_number').fetchall()
out = []; say = out.append
section = collections.OrderedDict()

say(f'# Mushafi Mushaf vs QUL\n\n- Layout: `{os.path.basename(LAYOUT)}` — {info[0]}, {info[1]} pages × {info[2]} lines, font {info[3]}')
say(f'- Glyphs: `{os.path.basename(GLYPHS)}` — {len(W)} entries')

# 1. QUL integrity
cov = [i for p, l, t, c, a, b, s in rows if t == 'ayah' for i in range(int(a), int(b) + 1)]
lt = collections.Counter(r[2] for r in rows)
last = {}
for i in ids:
    last[W[i][1]] = i
section['QUL integrity'] = [
    f'word ids 1..{ids[-1]} contiguous: {ids == list(range(1, len(ids) + 1))}',
    f'layout covers every word once, in order: {cov == ids}',
    f'line types: {dict(lt)} (expected 114 surah names, 112 basmalas)',
    f'ayahs: {len(last)}; surahs: {len({k.split(":")[0] for k in last})}',
    f'pages: {len({r[0] for r in rows})}'
]

# 2. Words and their order (glyphs compared without the separator spaces the app keeps inside some words)
Q = collections.defaultdict(list)
for p, l, t, c, a, b, s in rows:
    if t == 'ayah':
        Q[(p, l)] = [W[i] for i in range(int(a), int(b) + 1)]
diffs = []; spaced = []; moved = []
for p in range(1, 605):
    app = [(w[0].replace(' ', ''), w[1], int(l)) for l in sorted(P[str(p)]['lines'], key=int) for w in P[str(p)]['lines'][l]]
    spaced += [(p, int(l), w[1]) for l in P[str(p)]['lines'] for w in P[str(p)]['lines'][l] if ' ' in w[0]]
    q = [(g, k, l) for (pp, l) in sorted(k for k in Q if k[0] == p) for g, k, _ in Q[(pp, l)]]
    a2, q2 = [x[:2] for x in app], [x[:2] for x in q]
    if a2 != q2:
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a2, b=q2, autojunk=False).get_opcodes():
            if op != 'equal':
                diffs.append((p, op, a2[i1:i2], q2[j1:j2]))
    al, ql = [x[2] for x in app], [x[2] for x in q]
    if a2 == q2 and al != ql:
        moved.append((p, [(a2[i][1], al[i], ql[i]) for i in range(len(al)) if al[i] != ql[i]]))
section['Words and order'] = [f'app glyph entries: {sum(len(w) for p in P.values() for w in p["lines"].values())}, QUL: {len(W)}',
                              f'differences in the sequence of words: {len(diffs)}'] + \
    [f'page {p}: {op} app {a} → QUL {b}' for p, op, a, b in diffs] + \
    [f'same words, different line: page {p} {m}' for p, m in moved] + \
    [f'app words that hold a space between their glyphs (QUL has none): {len(spaced)} — e.g. {spaced[:4]}']

# 3. Ayah-end markers: in the app the flagged glyph must be the last glyph of its ayah, after all its words
endbad = []
for p, l, ws in app_lines(P):
    for w in ws:
        if w[2] and w[0].replace(' ', '') != W[last[w[1]]][0]:
            endbad.append((p, l, w[1]))
order_bad = []
seq = [(w[1], w[2]) for p, l, ws in app_lines(P) for w in ws]
for i, (k, e) in enumerate(seq):
    if e and i + 1 < len(seq) and seq[i + 1][0] == k:
        order_bad.append(k)
section['Ayah-end markers'] = [f'marker glyph differs from QUL: {endbad or "none"}',
                               f'marker shown before the end of its ayah (words of the same ayah follow it): {order_bad or "none"}']

# 4. Surah titles, basmalas and centred lines (the app infers titles/basmalas from empty lines)
versePages = {}
for p in range(1, 605):
    for k in P[str(p)]['keys']:
        versePages.setdefault(k, p)


def app_headings(p):
    data = P[str(p)]; L = {int(k): v for k, v in data['lines'].items()}; h = {}
    def need(c, first): return [(first - 1, ('surah_name', c))] if c in (1, 9) else [(first - 1, ('basmallah', None)), (first - 2, ('surah_name', c))]
    for key in data['keys']:
        c, v = map(int, key.split(':'))
        if v == 1 and versePages[key] == p:
            first = min(n for n in L if any(w[1] == key for w in L[n]))
            for n, hh in need(c, first):
                if n >= 1 and n not in L:
                    h[n] = hh
    if p < 604:
        NL = {int(k): v for k, v in P[str(p + 1)]['lines'].items()}
        for key in P[str(p + 1)]['keys']:
            c, v = map(int, key.split(':'))
            if v == 1 and versePages[key] == p + 1:
                first = min(n for n in NL if any(w[1] == key for w in NL[n]))
                for n, hh in need(c, first):
                    if n <= 0 and 15 + n not in L and 15 + n not in h:
                        h[15 + n] = hh
    return h, L


hd = []; cen = []
for p in range(1, 605):
    h, L = app_headings(p)
    qh = {l: (t, int(s) if t == 'surah_name' else None) for pp, l, t, c, a, b, s in rows if pp == p and t != 'ayah'}
    if qh != h:
        hd.append((p, h, qh))
    for pp, l, t, c, a, b, s in rows:
        if pp == p and t == 'ayah':
            tail = L[l][-1]; tc, tv = map(int, tail[1].split(':'))
            appc = p <= 2 or (tail[2] and tv == vc[tc])
            if bool(appc) != bool(c):
                cen.append((p, l, 'app centred' if appc else 'QUL centred'))
section['Surah titles and basmalas'] = [f'pages where they differ: {len(hd)}'] + [f'page {p}: app {h} QUL {q}' for p, h, q in hd]
section['Centred lines'] = [f'lines centred differently: {len(cen)}',
                            f'app centres these surah-ending lines that QUL justifies: {[x[:2] for x in cen if x[2] == "app centred"]}',
                            f'QUL centres these lines that the app justifies: {[x[:2] for x in cen if x[2] == "QUL centred"]}']

# 5. Fonts
af = app_page_fonts(); same = []; dif = []; miss = []
for p in range(1, 605):
    q = os.path.join(FONTS, f'p{p}.woff2')
    if p not in af or not os.path.exists(q):
        miss.append(p); continue
    (same if hashlib.md5(open(af[p], 'rb').read()).digest() == hashlib.md5(open(q, 'rb').read()).digest() else dif).append(p)
section['Page fonts'] = [f'byte-identical: {len(same)}/604; different: {dif or "none"}; missing: {miss or "none"}']

# 6. Line widths (optional)
if WIDTHS:
    import asyncio
    from playwright.async_api import async_playwright
    cmap = {(p, l): c for p, l, t, c, a, b, s in rows}
    data = {p: [(l, [g for g, _, _ in Q[(pp, l)]], [w[0].replace(' ', '') for w in P[str(p)]['lines'].get(str(l), [])])
                for (pp, l) in sorted(k for k in Q if k[0] == p)] for p in range(3, 605)}
    async def measure():
        async with async_playwright() as pw:
            b = await pw.chromium.launch(args=['--allow-file-access-from-files']); pg = await b.new_page()
            await pg.goto('file://' + os.path.abspath(FONTS) + '/'); res = {}
            for p in range(3, 605):
                res[p] = await pg.evaluate('''async ([u,rows])=>{const f=new FontFace('X',`url(${u})`);await f.load();document.fonts.add(f);
                  const c=document.createElement('canvas').getContext('2d');c.font='100px X';const w=ws=>ws.reduce((s,x)=>s+c.measureText(x).width,0);
                  const r=rows.map(([l,q,a])=>[l,w(q),w(a)]);document.fonts.delete(f);return r}''', ['file://' + os.path.abspath(os.path.join(FONTS, f'p{p}.woff2')), data[p]])
            await b.close(); return res
    res = asyncio.run(measure()); odd = []
    for p, r in res.items():
        full = [x for x in r if not cmap[(p, x[0])]]
        med = statistics.median(q for _, q, _ in full)
        for l, q, a in full:
            for who, v in (('QUL', q), ('app', a)):
                if abs(v - med) / med > 0.03 and l != 1:
                    odd.append(f'{who} page {p} line {l}: width {round(v)} vs page median {round(med)} ({(v - med) / med:+.1%})')
    section['Line widths (word on the wrong line)'] = [f'lines off by more than 3% (first lines excluded): {len(odd)}'] + odd

for k, v in section.items():
    say(f'\n## {k}\n' + '\n'.join(f'- {x}' for x in v))
print('\n'.join(out))
