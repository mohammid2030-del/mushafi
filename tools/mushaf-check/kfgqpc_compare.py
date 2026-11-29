# Compare the app's Mushaf data with the King Fahd Complex Hafs data.
import json, os, re, sys, glob, collections, csv
ROOT = sys.argv[1]
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../android/assets/')
def js(fn, var):
    s = open(A + fn, encoding='utf-8').read(); i = s.index(var); i = s.index('=', i) + 1
    while s[i] in ' \n': i += 1
    return json.JSONDecoder().raw_decode(s[i:])[0]
P = js('pages.js', 'mushafPages')
src = open(A + 'quran.js', encoding='utf-8').read(); C = json.JSONDecoder().raw_decode(src[src.index('['):])[0]
J = js('juzs.js', 'juzIndex')
vid = {v['verse_key']: v['id'] for ch in C for v in ch['verses']}
def app_juz(k): return next(j['juz_number'] for j in J if j['first_verse_id'] <= vid[k] <= j['last_verse_id'])
start_page = {}
for p in range(1, 605):
    for k in P[str(p)]['keys']: start_page.setdefault(k, p)

# find the Complex Hafs file (JSON preferred)
cands = [f for f in glob.glob(ROOT + '/**/*', recursive=True) if re.search(r'hafs', f, re.I) and f.lower().endswith(('.json', '.csv'))]
print('candidates:', [os.path.relpath(f, ROOT) for f in cands][:15])
rows = None
for f in sorted(cands, key=lambda x: (not x.endswith('.json'), 'smart' in x.lower(), len(x))):
    try:
        if f.endswith('.json'):
            d = json.load(open(f, encoding='utf-8-sig'))
            if isinstance(d, dict):
                d = next((v for v in d.values() if isinstance(v, list)), d)
            if isinstance(d, list) and d and isinstance(d[0], dict) and {'sura_no', 'aya_no'} <= set(d[0]):
                rows = d; print('using', os.path.relpath(f, ROOT), 'fields', list(d[0])); break
        else:
            d = list(csv.DictReader(open(f, encoding='utf-8-sig')))
            if d and {'sura_no', 'aya_no'} <= set(d[0]):
                rows = d; print('using', os.path.relpath(f, ROOT), 'fields', list(d[0])); break
    except Exception as e:
        print('skip', f, e)
if not rows: sys.exit('no Complex Hafs data found')

def skel(t):
    t = re.sub(r'[٠-٩۰-۹ 0-9]+$', '', t.strip())
    t = t.replace('ٰ', '').replace('ۧ', 'ي')
    t = re.sub(r'[ؐ-ًؚ-ٟۖ-ۭـ࣓-ࣿ]', '', t)
    t = re.sub('[أإآٱا]', '', t).replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي').replace('ء', '')
    return re.sub(r'[^ء-ي]', '', t)

issues = collections.defaultdict(list)
if len(rows) != 6236: issues['verse count'].append(len(rows))
juz_start = {}
for r in rows:
    k = f"{int(r['sura_no'])}:{int(r['aya_no'])}"
    if k not in vid: issues['unknown verse'].append(k); continue
    page = int(r.get('page') or 0); jz = int(r.get('jozz') or r.get('juz') or 0)
    if page and page != start_page[k]: issues['start page differs'].append((k, 'app', start_page[k], 'complex', page))
    if jz:
        juz_start.setdefault(jz, k)
        if jz != app_juz(k): issues['juz differs'].append((k, 'app', app_juz(k), 'complex', jz))
print('Complex juz starts:', juz_start)
idkey = {v['id']: v['verse_key'] for ch in C for v in ch['verses']}
for j in J:
    if juz_start.get(j['juz_number']) and idkey[j['first_verse_id']] != juz_start[j['juz_number']]:
        issues['juz start differs'].append((j['juz_number'], 'app', idkey[j['first_verse_id']], 'complex', juz_start[j['juz_number']]))
for f in glob.glob(ROOT + '/**/hafsData*.json', recursive=True):
    d = json.load(open(f, encoding='utf-8-sig')); d = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
    print('fields in', os.path.relpath(f, ROOT), list(d[0]))
for jn in (4, 7, 11, 26):
    k = juz_start.get(jn)
    if k: print(f'juz {jn} starts at {k} (Complex) on page {start_page[k]}; page {start_page[k]} first verse {P[str(start_page[k])]["keys"][0]}')
for k, v in issues.items(): print('DIFF', k, len(v), v[:12])
if not issues: print('ALL MATCH')
