"""Builds assets/surah-audio-more.json: reciters who are offered as whole surahs only.
Input: a folder with r-ar.json (MP3Quran /api/v3/reciters?language=ar), data.json (every file's size, length and the
publisher's verse timings), silence.jsonl (each verse start compared with the pauses in the recording itself) and
short.jsonl (the same for short surahs, where only the share of verse starts on a pause is meaningful).
A surah follows the verses only when the publisher's timings are complete, inside the recording, and fall on its pauses;
otherwise it is offered for listening only. Usage: build-surah-more.py <folder> [--check]"""
import json, re, sys, collections
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1] / 'assets'
OUT = ROOT / 'surah-audio-more.json'
SRC = Path(sys.argv[1])
# app id: (MP3Quran reciter, name shown, moshaf id or None for the reciter's first)
READERS = {2092: (92, 'ياسر الدوسري', None), 2217: (217, 'بندر بليلة', None), 2031: (31, 'سعود الشريم', None), 2062: (62, 'عبدالله عواد الجهني', None),
           2112: (112, 'محمد صديق المنشاوي', 112), 2086: (86, 'ناصر القطامي', None), 2137: (137, 'أحمد طالب بن حميد', None), 2012: (12, 'إدريس أبكر', None),
           2183: (21183, 'حسن الدغريري', None), 2019: (19, 'حمد الدغريري', None), 2058: (58, 'عبدالله البعيجان', None), 2100: (100, 'ماجد العنزي', None),
           2241: (241, 'محمد رفعت', None), 2264: (264, 'يونس اسويلص', None), 2219: (219, 'وديع اليمني', None), 2231: (231, 'هزاع البلوشي', None),
           2107: (107, 'محمد اللحيدان', None), 2139: (139, 'ماجد الزامل', None), 2078: (78, 'عماد زهير حافظ', None), 2069: (69, 'عبدالمحسن العبيكان', None),
           2072: (72, 'عبدالولي الأركاني', None)}
WARSH = {2264}  # its verse numbers differ from the app's Hafs mushaf
text = (ROOT / 'quran.js').read_text(encoding='utf8')
COUNTS = {c['id']: c['verses_count'] for c in json.loads(text[text.index('['):].rstrip(';\n '))}
people = {r['id']: r for r in json.loads((SRC / 'r-ar.json').read_text())['reciters']}
data = json.loads((SRC / 'data.json').read_text())
heard = {(i, c): r for i, c, r in map(json.loads, (SRC / 'silence.jsonl').read_text().splitlines()) if r and 'err' not in r}
heard.update({(i, c): r for i, c, r in map(json.loads, (SRC / 'short.jsonl').read_text().splitlines())})
def verdict(reader, person, row):
    n, t = COUNTS[row['c']], row.get('t')
    if reader in WARSH: return 'warsh'
    if not t: return 'no timings'
    if [x[0] for x in t] != list(range(1, n + 1)): return 'verse numbers'
    if any(x[2] <= x[1] for x in t) or any(b[1] < a[1] for a, b in zip(t, t[1:])): return 'order'
    if t[-1][2] > row['dur'] + 350: return 'longer than the file'
    h = heard.get((str(person), row['c']))
    if h is None or 'err' in h: return 'not compared'
    return 'off the pauses' if h['hit'] < .75 or (abs(h['best']) > 700 and not h.get('short')) else None
out, why = {}, collections.defaultdict(dict)
for reader, (person, name, moshaf) in READERS.items():
    m = next(x for x in people[person]['moshaf'] if moshaf in (None, x['id']))
    chapters = {}
    for row in sorted(data[str(person)], key=lambda r: r['c']):
        assert 'audio' not in row, (name, row)
        bad = verdict(reader, person, row); c = row['c']
        if bad: why[name].setdefault(bad, []).append(c)
        chapters[str(c)] = {'url': f"{m['server']}{c:03}.mp3", 'timings': [] if bad else row['t'], 'sourceVersion': 'mp3quran-primary-v1',
                            'verseTimingVerified': not bad, 'audioOffsetMs': 0, 'duration': row['dur'], 'byteSize': row['size'],
                            'verseCount': COUNTS[c], 'trimToTimings': False}
        assert chapters[str(c)]['url'].startswith('https://cdn.mp3quran.net/audio/')
    assert set(chapters) == set(m['surah_list'].split(',')), name
    out[str(reader)] = {'name': name, 'style': 'ورش عن نافع · MP3Quran' if reader in WARSH else 'حفص عن عاصم · MP3Quran', 'chapters': chapters}
result = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
if '--check' in sys.argv: assert OUT.read_text(encoding='utf8') == result, 'surah-audio-more.json is out of date'
else: OUT.write_text(result, encoding='utf8')
for r in out.values():
    print(r['name'], len(r['chapters']), 'surahs,', sum(c['verseTimingVerified'] for c in r['chapters'].values()), 'with verses', dict(why[r['name']]))
print(len(result.encode()) // 1024, 'KB')
