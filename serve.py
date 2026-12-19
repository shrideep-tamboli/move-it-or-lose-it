#!/usr/bin/env python3
"""Serve Move It or Lose It at http://127.0.0.1:8765 and open it in the browser.

Same as `python3 -m http.server 8765 --bind 127.0.0.1`, except it tells the browser not to cache the
game's files, so after an update you always get the new version instead of a mix of old and new.
Add --no-browser to skip opening the browser.
"""
import http.server
import os
import sys
import webbrowser

os.chdir(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript',
                      '.glb': 'model/gltf-binary', '.wav': 'audio/wav'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


for port in (8765, 0):            # 0 = any free port if 8765 is taken
    try:
        server = http.server.ThreadingHTTPServer(('127.0.0.1', port), NoCacheHandler)
        break
    except OSError:
        if port == 0:
            raise

url = 'http://127.0.0.1:%d/' % server.server_port
print('Move It or Lose It', url, flush=True)
print('Keep this window open while playing. Press Control+C to stop.', flush=True)
if '--no-browser' not in sys.argv:
    webbrowser.open(url)
with server:
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
