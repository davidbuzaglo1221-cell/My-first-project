#!/usr/bin/env python3
"""PostToolUse(Write|Edit|MultiEdit): instant syntax check of the file that was just changed.
Takes well under a second; never installs anything. On a real syntax error, exit 2 sends the
error back to Claude so it fixes it right away. TypeScript is checked by the stop gate."""
import json
import py_compile
import shutil
import subprocess
import sys
from pathlib import Path

try:
    data = json.load(sys.stdin)
except ValueError:
    sys.exit(0)
path = Path((data.get("tool_input") or {}).get("file_path", ""))
if not path.is_file() or "node_modules" in path.parts:
    sys.exit(0)

error = ""
suffix = path.suffix.lower()
try:
    if suffix == ".json" and path.name not in {"tsconfig.json", "jsconfig.json"}:  # tsconfig allows comments
        json.loads(path.read_text(encoding="utf-8"))
    elif suffix == ".py":
        py_compile.compile(str(path), doraise=True)
    elif suffix in {".sh", ".bash"}:
        r = subprocess.run(["bash", "-n", str(path)], capture_output=True, text=True, timeout=10)
        error = r.stderr
    elif suffix in {".js", ".mjs", ".cjs"} and shutil.which("node"):
        r = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True, timeout=10)
        error = r.stderr
except (ValueError, py_compile.PyCompileError) as exc:
    error = str(exc)
except subprocess.TimeoutExpired:
    sys.exit(0)

if error.strip():
    print(f"✗ שגיאת תחביר ב-{path.name} — לתקן לפני שממשיכים:\n{error.strip()[:1500]}", file=sys.stderr)
    sys.exit(2)
sys.exit(0)
