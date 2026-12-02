"""Local test server that tells browsers not to cache, so edits show up on reload.

    python3 serve.py          # http://localhost:5174
    python3 serve.py 8080     # another port
"""
import functools
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 5174
handler = functools.partial(NoCacheHandler, directory=os.path.dirname(os.path.abspath(__file__)))
print(f"Serving on http://localhost:{port}  (screen: http://localhost:{port}/screen.html)")
http.server.ThreadingHTTPServer(("", port), handler).serve_forever()
