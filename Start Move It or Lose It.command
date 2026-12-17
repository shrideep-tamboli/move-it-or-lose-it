#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! python3 -c 'import http.server' >/dev/null 2>&1; then
  echo 'This launcher needs Python 3. Install it from https://www.python.org/downloads/macos/ and reopen this file.'
  read -r answer
  exit 1
fi
exec python3 - <<'PY'
import http.server
import subprocess

for port in (8765, 0):
    try:
        server = http.server.ThreadingHTTPServer(('127.0.0.1', port), http.server.SimpleHTTPRequestHandler)
        break
    except OSError:
        if port == 0:
            raise
url = 'http://127.0.0.1:%d/' % server.server_port
print('Move It or Lose It', url, flush=True)
print('Keep Terminal open while playing. Press Control+C to stop.', flush=True)
with server:
    subprocess.run(['/usr/bin/open', url], check=False)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
