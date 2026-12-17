@echo off
cd /d "%~dp0"
echo Move It or Lose It is running at http://127.0.0.1:8765
echo Leave this window open while you play. Press Ctrl+C to stop the server.
python -m http.server 8765 --bind 127.0.0.1
pause
