#!/usr/bin/env python3
"""PreToolUse(Bash): before any `git commit`, scan what is about to be committed for secrets.
Blocks the commit (exit 2) only when a secret is found. Fast: reads the diff only."""
import json
import os
import re
import subprocess
import sys

try:
    data = json.load(sys.stdin)
except ValueError:
    sys.exit(0)
cmd = (data.get("tool_input") or {}).get("command", "")
if not re.search(r"\bgit\b[^|;&]*\bcommit\b", cmd):
    sys.exit(0)

here = os.path.dirname(os.path.abspath(__file__))
scan = os.path.join(here, "secret_scan.py")
cwd = data.get("cwd") or os.getcwd()
top = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, cwd=cwd).stdout.strip()
cwd = top or cwd  # git prints paths relative to the repo root
# `git commit -a` / `-am` stages tracked changes at commit time: scan those too.
# `git add ... && git commit` stages files after this hook runs: scan unstaged and untracked files too.
if re.search(r"\bcommit\b.*\s-[a-zA-Z]*a", cmd) or re.search(r"\bgit\s+add\b", cmd):
    def lines(*a):
        return subprocess.run(["git", *a], capture_output=True, text=True, cwd=cwd).stdout.split()
    changed = lines("diff", "--name-only") + lines("ls-files", "--others", "--exclude-standard")
    if changed:
        r = subprocess.run([sys.executable, scan, "--files", *changed], cwd=cwd, capture_output=True, text=True)
        if r.returncode == 2:
            sys.stderr.write(r.stderr)
            sys.exit(2)
r = subprocess.run([sys.executable, scan, "--staged"], cwd=cwd, capture_output=True, text=True)
if r.returncode == 2:
    sys.stderr.write(r.stderr)
    sys.exit(2)
sys.exit(0)
