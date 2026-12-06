# Checks the app's Quran text and Mushaf pages against independent reference texts.
# Supported references (format detected automatically):
#   - Tanzil Quran text, "sura|aya|text" with its copyright block (https://tanzil.net/download/)
#   - King Fahd Complex Hafs data (hafsData*.json / *.csv with sura_no|sora, aya_no, aya_text, page, line_start, line_end, jozz)
# Optional: --qul LAYOUT.db GLYPHS.json  also checks the QUL word-by-word data and layout against the references.
# Read-only. Every normalisation is done on temporary copies used for comparison; nothing is corrected or replaced.
# usage: python reference_compare.py REF [REF ...] [--qul LAYOUT.db GLYPHS.json] > report.md
import collections, csv, glob, json, os, re, sqlite3, sys, unicodedata
from mushaf_data import app_pages, app_chapters, app_text, app_juz_of

args = sys.argv[1:]
QUL = None
if '--qul' in args:
    i = args.index('--qul'); QUL = args[i + 1:i + 3]; del args[i:i + 3]
P = app_pages(); C = app_chapters(); U = app_text(); JUZ = app_juz_of()
counts = {c['id']: c['verses_count'] for c in C}
out = []; say = out.append


# ---------- reading the references ----------
def read_tanzil(path):
    rows = {}; header = []
    for line in open(path, encoding='utf-8-sig'):
        line = line.rstrip('\n')
        if line.startswith('#'):
            header.append(line.lstrip('# ').rstrip()); continue
        if line.strip():
            s, a, t = line.split('|', 2); rows[(int(s), int(a))] = {'text': t}
    h = '\n'.join(header)
    m = re.search(r'Tanzil Quran Text \(([^,]+), Version ([\d.]+)\)', h); lic = re.search(r'License:\s*(.+)', h)
    meta = {'source': 'Tanzil', 'file': os.path.basename(path), 'type': m.group(1) if m else '?', 'version': m.group(2) if m else '?',
            'license': lic.group(1).strip() if lic else '?', 'terms': 'verbatim copies only, credit Tanzil with a link to tanzil.net' if 'CHANGING IT IS NOT ALLOWED' in h else '?'}
    return meta, rows


def read_complex(path):
    if path.endswith('.json'):
        d = json.load(open(path, encoding='utf-8-sig')); d = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
    else:
        d = list(csv.DictReader(open(path, encoding='utf-8-sig')))
    rows = {}
    for r in d:
        k = (int(r.get('sura_no') or r.get('sora')), int(r['aya_no']))
        rows[k] = {'text': r['aya_text'], 'page': int(r.get('page') or 0), 'line_start': int(r.get('line_start') or 0),
                   'line_end': int(r.get('line_end') or 0), 'juz': int(r.get('jozz') or r.get('juz') or 0)}
    v = re.search(r'v(\d+)', os.path.basename(path))
    return {'source': 'King Fahd Complex Hafs data', 'file': os.path.basename(path), 'type': 'Uthmani, Complex Unicode',
            'version': v.group(1) if v else '?'}, rows


def find_refs(paths):
    refs = []
    for p in paths:
        for f in sorted([p] if os.path.isfile(p) else glob.glob(p + '/**/*', recursive=True)):
            if not os.path.isfile(f):
                continue
            if f.endswith('.txt') and re.match(r'\d+\|\d+\|', open(f, encoding='utf-8-sig', errors='ignore').read(200)):
                refs.append(read_tanzil(f))
            elif re.search(r'hafsData[^/]*\.(json|csv)$', f):
                refs.append(read_complex(f))
    return refs


# ---------- comparison-only normalisation (on copies) ----------
WAQF = set('\u06d6\u06d7\u06d8\u06d9\u06da\u06db\u06dc')   # small high pause marks
SAJDA, HIZB = '\u06e9', '\u06de'
DIGITS = re.compile('[٠-٩۰-۹0-9]+')
FORMAT = re.compile('[\u00a0\u200c-\u200f\u2066-\u2069\ufeff]')


def tokens(t):
    """Words of an ayah without standalone marks (pause marks, sajda, hizb sign) and without the ayah number."""
    return [w for w in FORMAT.sub(' ', t).split() if not DIGITS.fullmatch(w) and not all(c in WAQF or c in (SAJDA, HIZB) for c in w)]


def letters(w):
    """Base letters only (combining marks, small letters and tatweel removed)."""
    return ''.join(c for c in unicodedata.normalize('NFC', w) if unicodedata.category(c) == 'Lo' and c != '\u0640')


RASM = str.maketrans({'ي': 'ى', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ؤ': 'و', 'ئ': 'ى', 'ء': None})


def rasm(w):
    """Letters with the encoding conventions that differ between sources unified (dotted/dotless final yaa, hamza seats,
    alef forms). Whatever still differs is a real difference in the written word."""
    return letters(w).translate(RASM)


def strip_basmala(k, toks):
    if k[1] == 1 and k[0] not in (1, 9) and [letters(w) for w in toks[:4]] == ['بسم', 'ٱلله', 'ٱلرحمن', 'ٱلرحيم']:
        return toks[4:], True
    return toks, False


def marks(t):
    return ''.join(c for c in t if c in WAQF or c == SAJDA)


# ---------- the app's glyph words, and QUL's ----------
app_words = collections.Counter(); app_start = {}
for p in range(1, 605):
    for l in sorted(P[str(p)]['lines'], key=int):
        for g, k, end in P[str(p)]['lines'][l]:
            key = tuple(map(int, k.split(':'))); app_start.setdefault(key, p)
            if not end:
                app_words[key] += 1
qul_words = qul_pos = None
if QUL:
    G = json.load(open(QUL[1], encoding='utf-8'))
    W = {int(v['id']): (int(v['surah']), int(v['ayah'])) for v in G.values()}
    lastid = {}
    for i in sorted(W):
        lastid[W[i]] = i
    qul_words = collections.Counter(W[i] for i in W if lastid[W[i]] != i)
    qul_pos = {}
    db = sqlite3.connect(f'file:{QUL[0]}?mode=ro', uri=True)
    for p, l, a, b in db.execute("select page_number, line_number, first_word_id, last_word_id from pages where line_type='ayah'"):
        for i in range(int(a), int(b) + 1):   # positions of the words (the ayah-number glyph is left out)
            if lastid[W[i]] != i:
                s = qul_pos.setdefault(W[i], [(p, l), (p, l)]); s[0] = min(s[0], (p, l)); s[1] = max(s[1], (p, l))


# ---------- report ----------
refs = find_refs(args)
if not refs:
    sys.exit('no reference text found')
say('# Mushafi Quran text vs independent references\n')
say('Normalisation is applied to temporary copies only. No Quran text was changed or replaced.')
for meta, R in refs:
    say(f"\n## {meta['source']} — `{meta['file']}`\n")
    say('### Edition\n' + '\n'.join(f'- {k}: {v}' for k, v in meta.items() if k not in ('source', 'file')))
    words_of = lambda k: [letters(w) for w in tokens(R[k]['text'])] if k in R else []
    hafs = [('1:4 م\u064e\u0670ل\u0650ك\u0650 (Hafs)', 'ملك' in words_of((1, 4)) or 'مالك' in words_of((1, 4))),
            ('2:10 ي\u064eك\u06e1ذ\u0650ب\u064fون\u064e, not ي\u064fك\u064eذ\u0650\u0651ب\u064fون\u064e (Hafs)', 'يكذبون' in words_of((2, 10))),
            ('6236 ayahs (Kufan count), al-Fatiha starts with the basmala as ayah 1', len(R) == 6236 and words_of((1, 1))[:1] == ['بسم'])]
    say('- riwaya checks: ' + '; '.join(f"{n}: {'yes' if ok else 'NO'}" for n, ok in hafs))

    issues = collections.OrderedDict((k, []) for k in ['structure', 'letters', 'word count', 'pause marks', 'sajda', 'page', 'lines', 'juz'])
    if len(R) != 6236:
        issues['structure'].append(f'{len(R)} ayahs')
    per = collections.Counter(s for s, a in R)
    issues['structure'] += [f'surah {s}: reference {per[s]} ayahs, app {counts[s]}' for s in range(1, 115) if per[s] != counts[s]]
    issues['structure'] += [f'{k} not in the app' for k in R if k not in U]
    sajda_ref = sorted(k for k in R if SAJDA in R[k]['text']); sajda_app = sorted(k for k in U if SAJDA in U[k])
    if sajda_ref != sajda_app:
        issues['sajda'].append(f'reference {sajda_ref}; app text {sajda_app}')
    basm = style = 0
    for k in sorted(R):
        if k not in U:
            continue
        rt, had = strip_basmala(k, tokens(R[k]['text'])); basm += had
        at, _ = strip_basmala(k, tokens(U[k]))
        if len(rt) != len(at):
            same = ''.join(map(rasm, rt)) == ''.join(map(rasm, at))
            issues['word count'].append(f'{k[0]}:{k[1]}: reference {len(rt)} words, app text {len(at)}'
                                        + (' (same letters, words divided differently)' if same else ''))
            if not same:
                issues['letters'].append(f'{k[0]}:{k[1]}: reference «{" ".join(rt)}», app «{" ".join(at)}»')
        else:
            for i, (x, y) in enumerate(zip(rt, at), 1):
                if rasm(x) != rasm(y):
                    issues['letters'].append(f'{k[0]}:{k[1]} word {i}: reference «{x}», app «{y}»')
                elif x != y:
                    style += 1
        if marks(R[k]['text']) != marks(U[k]):
            issues['pause marks'].append(f"{k[0]}:{k[1]}: reference {marks(R[k]['text']) or '—'}, app {marks(U[k]) or '—'}")
        for name, cnt in (('app Mushaf glyphs', app_words), ('QUL glyphs', qul_words)):
            if cnt is not None and cnt[k] != len(rt):
                issues['word count'].append(f'{k[0]}:{k[1]}: reference {len(rt)} words, {name} {cnt[k]}')
        r = R[k]
        if r.get('page'):
            if r['page'] != app_start.get(k):
                issues['page'].append(f"{k[0]}:{k[1]} starts on page {r['page']} (reference), {app_start.get(k)} (app)")
            if qul_pos and qul_pos[k][0][0] != r['page']:
                issues['page'].append(f"{k[0]}:{k[1]} starts on page {r['page']} (reference), {qul_pos[k][0][0]} (QUL)")
            if qul_pos and r['line_start'] and (qul_pos[k][0][1], qul_pos[k][1][1]) != (r['line_start'], r['line_end']):
                issues['lines'].append(f"{k[0]}:{k[1]}: lines {r['line_start']}–{r['line_end']} on page {r['page']} (reference), "
                                       f"QUL page {qul_pos[k][0][0]} line {qul_pos[k][0][1]} – page {qul_pos[k][1][0]} line {qul_pos[k][1][1]}")
            if r['juz'] and r['juz'] != JUZ.get(k):
                issues['juz'].append(f"{k[0]}:{k[1]} juz {r['juz']} (reference), {JUZ.get(k)} (app)")
    has_pages = any(R[x].get('page') for x in R)
    say(f'\n### Results\n- ayahs compared: {len(R)}; basmala at the start of the first ayah (removed for comparison): {basm}')
    say(f'- words with the same letters but a different encoding of diacritics, hamza, alef or final yaa: {style}')
    say(f'- sajda ayahs in the reference ({len(sajda_ref)}): {", ".join(f"{s}:{a}" for s, a in sajda_ref)}')
    for k, v in issues.items():
        if k in ('page', 'lines', 'juz') and not has_pages:
            continue
        more = f'\n  - … {len(v) - 60} more' if len(v) > 60 else ''
        say(f'- {k}: {len(v)} difference(s)' + ('\n' + '\n'.join(f'  - {x}' for x in v[:60]) + more if v else ''))
print('\n'.join(out))
