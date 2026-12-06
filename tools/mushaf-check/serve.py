# Test server for the web UI in a desktop browser: serves android/assets like the apps do, and answers
# mushaf-db/page/N.json from the Mushaf database exactly as Android's MushafDb and iOS's MushafDatabase do.
# usage: python serve.py [PORT]   (default 8765)
import http.server, json, os, sqlite3, sys, threading

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../android/assets')
LOCK = threading.Lock()
DB = sqlite3.connect(f"file:{os.path.join(ASSETS, 'mushaf/qpc-v2.db')}?mode=ro", uri=True, check_same_thread=False)


def page(n):
    with LOCK:
        return _page(n)


def _page(n):
    rows = DB.execute('SELECT line, type, centered, surah FROM lines WHERE page = ? ORDER BY line', (n,)).fetchall()
    lines = [[l, t, c, s, []] for l, t, c, s in rows]; at = {r[0]: r for r in lines}
    for l, g, s, a, e in DB.execute('SELECT line, glyph, surah, ayah, is_end FROM words WHERE page = ? ORDER BY id', (n,)):
        at[l][4].append([g, f'{s}:{a}', e == 1])
    return json.dumps({'page': n, 'lines': lines}, ensure_ascii=False).encode()


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ASSETS, **k)

    def do_GET(self):
        p = self.path.split('?')[0]
        if p.startswith('/mushaf-db/page/') and p.endswith('.json'):
            try:
                n = int(p[16:-5]); assert 1 <= n <= 604
            except Exception:
                return self.send_error(404)
            body = page(n)
            self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(body))); self.end_headers()
            return self.wfile.write(body)
        return super().do_GET()

    def log_message(self, *a):
        pass


http.server.ThreadingHTTPServer(('', int(sys.argv[1]) if len(sys.argv) > 1 else 8765), Handler).serve_forever()
