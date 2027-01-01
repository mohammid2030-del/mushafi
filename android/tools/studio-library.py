"""The studio's full-size photographs and films are not inside the app: it fetches each one on first use from the release TAG.
This writes what the app checks them against (assets/studio/library.json); --out DIR also lays them out as the release's files."""
import hashlib, json, os, shutil, sys
ROOT = os.path.join(os.path.dirname(__file__), '..'); SRC = os.path.join(ROOT, 'studio-library'); TAG = 'studio-library-1'
files = {}
for folder in ('', 'v'):
    for n in sorted(os.listdir(os.path.join(SRC, folder))):
        p = os.path.join(SRC, folder, n)
        if os.path.isfile(p): b = open(p, 'rb').read(); files[(folder + '/' if folder else '') + n] = [len(b), hashlib.sha256(b).hexdigest()]
text = json.dumps({'base': 'https://github.com/mohammid2030-del/mushafi/releases/download/' + TAG + '/', 'files': files}, separators=(',', ':')) + '\n'
to = os.path.join(ROOT, 'assets', 'studio', 'library.json')
if '--check' in sys.argv:
    if open(to).read() != text: sys.exit('assets/studio/library.json does not match studio-library')
else: open(to, 'w').write(text)
if '--out' in sys.argv:
    out = sys.argv[sys.argv.index('--out') + 1]; os.makedirs(out, exist_ok=True)
    for n in files: shutil.copy(os.path.join(SRC, n), os.path.join(out, n.replace('/', '-')))
print(len(files), 'files,', sum(v[0] for v in files.values()) // 1048576, 'MB')
