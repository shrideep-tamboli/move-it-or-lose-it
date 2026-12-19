@echo off
cd /d "%~dp0"
echo Starting Move It or Lose It at http://127.0.0.1:8765
echo Leave this window open while you play. Press Ctrl+C to stop the server.
python serve.py 2>nul || py serve.py
pause
