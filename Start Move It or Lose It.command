#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! python3 -c 'import http.server' >/dev/null 2>&1; then
  echo 'This launcher needs Python 3. Install it from https://www.python.org/downloads/macos/ and reopen this file.'
  read -r answer
  exit 1
fi
exec python3 serve.py
