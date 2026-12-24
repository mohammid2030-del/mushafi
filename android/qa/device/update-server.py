#!/usr/bin/env python3
"""Test stand-in for mushafiapp.com (emulator tests only): /api/app-update and /download/<file> over HTTPS.
Usage: update-server.py DIR CERT KEY [PORT]. DIR/manifest.json is the manifest; the APKs sit next to it."""
import http.server, os, ssl, sys

DIR, CERT, KEY = sys.argv[1:4]
PORT = int(sys.argv[4]) if len(sys.argv) > 4 else 8443


class Handler(http.server.BaseHTTPRequestHandler):
    def target(self):
        path = self.path.split('?')[0]
        if path == '/api/app-update':
            return os.path.join(DIR, 'manifest.json'), 'application/json; charset=utf-8'
        if path.startswith('/download/') and '/' not in path[len('/download/'):]:
            return os.path.join(DIR, path[len('/download/'):]), 'application/vnd.android.package-archive'
        return None, None

    def answer(self, body):
        f, kind = self.target()
        if not f or not os.path.isfile(f):
            self.send_error(404)
            return
        size = os.path.getsize(f)
        self.send_response(200)  # adds the Date header the app uses as server time
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(size))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if body:
            with open(f, 'rb') as src:
                while chunk := src.read(1 << 20):
                    self.wfile.write(chunk)

    def do_HEAD(self):
        self.answer(False)

    def do_GET(self):
        self.answer(True)

    def log_message(self, fmt, *args):
        sys.stderr.write('[server] ' + fmt % args + '\n')


server = http.server.ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(CERT, KEY)
server.socket = ctx.wrap_socket(server.socket, server_side=True)
server.serve_forever()
