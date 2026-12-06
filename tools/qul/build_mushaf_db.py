# Builds the Mushaf database the app reads page by page (android/assets/mushaf/qpc-v2.db, shared with iOS)
# from the official Quranic Universal Library files, unchanged:
#   - KFGQPC V2 layout, 1421H print (qpc-v2-15-lines.db): https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print
#   - QPC V2 glyph, word by word (qpc-v2.json): https://qul.tarteel.ai/resources/quran-script/qpc-v2-glyph-word-by-word
# The glyph text and the line layout are copied as they are; the script only joins them and then re-reads the
# result to prove it matches the sources exactly. It stops (and writes nothing) on any mismatch.
# usage: python build_mushaf_db.py LAYOUT.db GLYPHS.json
import collections, hashlib, json, os, sqlite3, sys, tempfile

LAYOUT, GLYPHS = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../android/assets/mushaf/qpc-v2.db')
md5 = lambda f: hashlib.md5(open(f, 'rb').read()).hexdigest()

src = sqlite3.connect(f'file:{LAYOUT}?mode=ro', uri=True)
info = src.execute('select name, number_of_pages, lines_per_page, font_name from info').fetchone()
layout = src.execute('select page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number '
                     'from pages order by page_number, line_number').fetchall()
G = json.load(open(GLYPHS, encoding='utf-8'))
words = sorted(((int(v['id']), int(v['surah']), int(v['ayah']), int(v['word']), v['text']) for v in G.values()))
last = {}
for i, s, a, w, t in words:
    last[(s, a)] = i
where = {}
for p, l, t, c, a, b, s in layout:
    if t == 'ayah':
        for i in range(int(a), int(b) + 1):
            assert i not in where, f'word {i} on two lines'
            where[i] = (p, l)
assert len(where) == len(words) == words[-1][0] and info[1] == 604 and info[2] == 15, 'unexpected source files'

tmp = tempfile.NamedTemporaryFile(suffix='.db', delete=False).name
db = sqlite3.connect(tmp)
db.executescript('''
PRAGMA page_size = 4096;
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE lines (page INTEGER NOT NULL, line INTEGER NOT NULL, type TEXT NOT NULL, centered INTEGER NOT NULL,
                    surah INTEGER, first_word INTEGER, last_word INTEGER, PRIMARY KEY (page, line)) WITHOUT ROWID;
CREATE TABLE words (id INTEGER PRIMARY KEY, surah INTEGER NOT NULL, ayah INTEGER NOT NULL, word INTEGER NOT NULL,
                    glyph TEXT NOT NULL, page INTEGER NOT NULL, line INTEGER NOT NULL, is_end INTEGER NOT NULL);
CREATE INDEX words_page ON words (page, id);
CREATE INDEX words_verse ON words (surah, ayah, word);
''')
meta = {
    'schema': '1',
    'name': info[0], 'pages': str(info[1]), 'lines_per_page': str(info[2]), 'font': 'QPC V2 (fonts/p1..p604.woff2)',
    'layout_source': 'QUL KFGQPC V2 layout 1421H print — https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print',
    'glyph_source': 'QUL QPC V2 glyph word by word — https://qul.tarteel.ai/resources/quran-script/qpc-v2-glyph-word-by-word',
    'layout_md5': md5(LAYOUT), 'glyph_md5': md5(GLYPHS),
    'credit': 'Mushaf al-Madinah, King Fahd Glorious Quran Printing Complex; data from Quranic Universal Library (Tarteel)',
}
db.executemany('INSERT INTO meta VALUES (?, ?)', meta.items())
db.executemany('INSERT INTO lines VALUES (?, ?, ?, ?, ?, ?, ?)',
               [(p, l, t, int(c), int(s) if s != '' else None, int(a) if a != '' else None, int(b) if b != '' else None)
                for p, l, t, c, a, b, s in layout])
db.executemany('INSERT INTO words VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
               [(i, s, a, w, t, *where[i], int(last[(s, a)] == i)) for i, s, a, w, t in words])
db.commit(); db.execute('VACUUM'); db.close()

# re-read and prove the result matches the sources exactly
chk = sqlite3.connect(f'file:{tmp}?mode=ro', uri=True)
assert chk.execute('select page, line, type, centered, ifnull(first_word,""), ifnull(last_word,""), ifnull(surah,"") from lines order by page, line').fetchall() == \
    [(p, l, t, int(c), a if a == '' else int(a), b if b == '' else int(b), s if s == '' else int(s)) for p, l, t, c, a, b, s in layout], 'lines differ'
got = chk.execute('select id, surah, ayah, word, glyph from words order by id').fetchall()
assert got == words, 'words differ'
for i, p, l in chk.execute('select id, page, line from words'):
    assert where[i] == (p, l)
ends = chk.execute('select count(*) from words where is_end = 1').fetchone()[0]
assert ends == len(last) == 6236, 'ayah count'
types = collections.Counter(r[0] for r in chk.execute('select type from lines'))
assert types == {'ayah': 8820, 'surah_name': 114, 'basmallah': 112}, types
chk.close()
os.makedirs(os.path.dirname(OUT), exist_ok=True)
os.replace(tmp, OUT); os.chmod(OUT, 0o644)
print(f'wrote {os.path.relpath(OUT)} ({os.path.getsize(OUT) // 1024} KB): {len(words)} words, {len(layout)} lines, {ends} ayahs — identical to the QUL files')
