#!/bin/bash
# One-time install on a Mac (or Linux). Free and open source only. Safe to run again.
set -e
cd "$(dirname "$0")"
if ! command -v ffmpeg >/dev/null; then
  if command -v brew >/dev/null; then brew install ffmpeg; else echo "צריך FFmpeg: https://brew.sh ואז brew install ffmpeg"; exit 1; fi
fi
PY=$(command -v python3.12 || command -v python3.11 || command -v python3)
[ -d .venv ] || "$PY" -m venv .venv
./.venv/bin/pip install -q --upgrade pip
./.venv/bin/pip install -q -r requirements.txt
./.venv/bin/python -c "from pathlib import Path; from engine.matte import ensure_model; ensure_model(Path('ASSETS/models'))"
./.venv/bin/python -c "from pathlib import Path; from engine.backgrounds import build_generated; build_generated(Path('.'))"
./.venv/bin/python studio.py check
echo "מוכן. לפתיחת לוח הבקרה: לחיצה כפולה על open-studio.command"
