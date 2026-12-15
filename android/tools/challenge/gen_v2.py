# Builds content/challenge/bank-v2.json from questions_v2.py, checking every source first.
# Quran keywords must appear in the cited verse; Muslim keywords pick the hadith from assets/muslim-library.json.
# Usage: python3 tools/challenge/gen_v2.py [--show]   (--show prints the hadith picked for each Muslim source)
import json, os, random, re, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.abspath(here + '/../..')
exec(open(here + '/questions_v2.py', encoding='utf8').read())

def norm(t):
    t = re.sub('[أإآٱ]', 'ا', t).replace('ة', 'ه').replace('ى', 'ي').replace('ؤ', 'و').replace('ئ', 'ي')
    return re.sub('[^ء-ي]', '', t)

muslim = json.load(open(root + '/assets/muslim-library.json', encoding='utf8'))['entries']
muslim_norm = [(e['id'], norm(e['text']), e['text']) for e in muslim]
verses = json.loads(subprocess.check_output(['node', '-e', "const fs=require('fs'),vm=require('vm');const c={};vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[1],'utf8')+';this.d=chapters',c);const o={};for(const s of c.d)for(const v of s.verses)o[v.verse_key]=v.text_uthmani;process.stdout.write(JSON.stringify(o))", root + '/assets/quran.js']))

prefix = {'quran': 'qr', 'prophets': 'pr', 'sira': 'sr', 'sahaba': 'sh', 'history': 'hs', 'hadith': 'hd', 'fiqh': 'fq', 'general': 'gn', 'scholars': 'sc'}
out, err, seen, counter = [], [], set(), {}
rnd = random.Random('mushafi-bank-v2')
for cat, d, qt, ok, wrong, ex, src in Q:
    if cat not in prefix or d not in (1, 2, 3): err.append('category/difficulty ' + qt)
    if len(wrong) != 3 or len({ok, *wrong}) != 4: err.append('options ' + qt)
    if not ex.strip(): err.append('explanation ' + qt)
    key = norm(qt)
    if key in seen: err.append('duplicate ' + qt)
    seen.add(key)
    kind = src[0]
    if kind == 'quran':
        text = verses.get(src[1])
        if not text: err.append('missing verse ' + src[1])
        elif norm(src[2]) not in norm(text): err.append(f'keyword {src[2]} not in {src[1]}: {text}')
        source = {'kind': 'quran', 'keys': [src[1]]}
    elif kind == 'muslim':
        hits = [(i, raw) for i, n, raw in muslim_norm if norm(src[1]) in n and (len(src) < 3 or i == src[2])]
        if not hits: err.append('no Muslim hadith has: ' + src[1]); continue
        source = {'kind': 'muslim', 'id': hits[0][0]}
        if '--show' in sys.argv: print(f'{qt}\n  → {hits[0][0]}: {hits[0][1][:160]}\n')
    elif kind == 'bukhari': source = {'kind': 'bukhari', 'id': src[1]}
    elif kind == 'book': source = {'kind': 'book', 'ref': src[1]}
    else: err.append('source ' + qt); continue
    counter[cat] = counter.get(cat, 0) + 1
    opts = [ok] + wrong; rnd.shuffle(opts)
    out.append({'id': f'v2-{prefix[cat]}-{counter[cat]:03d}', 'category': cat, 'difficulty': d, 'question': qt, 'options': opts, 'correct': opts.index(ok), 'explanation': ex, 'source': source})

cells = {}
for x in out: cells[(x['category'], x['difficulty'])] = cells.get((x['category'], x['difficulty']), 0) + 1
for c in prefix:
    for d in (1, 2, 3):
        if cells.get((c, d), 0) < 12: err.append(f'only {cells.get((c, d), 0)} questions in {c} level {d}')
if err: print('\n'.join(err)); sys.exit(1)
json.dump(out, open(root + '/content/challenge/bank-v2.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('ok', len(out), {c: [cells[(c, d)] for d in (1, 2, 3)] for c in prefix})
