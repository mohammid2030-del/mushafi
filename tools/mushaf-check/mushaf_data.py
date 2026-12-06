# Read-only loaders shared by the Mushaf check tools. Nothing here writes to the app's data.
import json, os, re

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../android/assets/')


def _js_value(fn, var):
    s = open(ASSETS + fn, encoding='utf-8').read()
    i = s.index('=', s.index(var)) + 1
    while s[i] in ' \n':
        i += 1
    return json.JSONDecoder().raw_decode(s[i:])[0]


def app_pages():
    """mushafPages: {page: {lines: {line: [[glyphs, 's:a', is_ayah_end], ...]}, keys, juz, hizb}}"""
    return _js_value('pages.js', 'mushafPages')


def app_chapters():
    s = open(ASSETS + 'quran.js', encoding='utf-8').read()
    return json.JSONDecoder().raw_decode(s[s.index('['):])[0]


def app_text():
    """{(surah, ayah): text_uthmani} exactly as stored in the app."""
    return {tuple(map(int, v['verse_key'].split(':'))): v['text_uthmani'] for c in app_chapters() for v in c['verses']}


def app_page_fonts():
    d = ASSETS + 'fonts/'
    return {int(m.group(1)): d + f for f in os.listdir(d) for m in [re.match(r'p(\d+)\.woff2$', f)] if m}


def app_lines(P):
    """[(page, line, [(glyphs, 's:a', end), ...])] in reading order."""
    return [(p, int(l), [tuple(w) for w in P[str(p)]['lines'][l]]) for p in range(1, 605)
            for l in sorted(P[str(p)]['lines'], key=int)]


def app_juz_of():
    """{(surah, ayah): juz} from the app's juz index."""
    J = _js_value('juzs.js', 'juzIndex'); ids = {v['id']: tuple(map(int, v['verse_key'].split(':'))) for c in app_chapters() for v in c['verses']}
    return {ids[i]: j['juz_number'] for j in J for i in range(j['first_verse_id'], j['last_verse_id'] + 1)}
