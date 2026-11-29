#!/usr/bin/env python3
"""Secret scanner for Claude Code hooks and manual audits. No dependencies.

Modes:
  (stdin hook JSON)  PreToolUse on Write/Edit/MultiEdit: blocks writing a secret into a file.
  --staged           scan the staged git diff (used before `git commit`).
  --all              scan every tracked file in the repo.
  --files a b ...    scan the given files.
Exit 2 = secret found (Claude Code blocks the action and shows the message).
"""
import json
import re
import subprocess
import sys
from pathlib import Path

PATTERNS = [
    ("Anthropic API key", r"\bsk-ant-[A-Za-z0-9_\-]{20,}"),
    ("OpenAI API key", r"\bsk-(?!ant-)(?:proj-|svcacct-)?(?=[A-Za-z0-9_\-]*\d)[A-Za-z0-9_\-]{32,}"),
    ("GitHub token", r"(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,}"),
    ("AWS access key", r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b"),
    ("Google API key", r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    ("Slack token", r"\bxox[abposr]-[A-Za-z0-9-]{10,}"),
    ("Stripe live key", r"\b(?:sk|rk)_live_[A-Za-z0-9]{20,}"),
    ("Hugging Face token", r"\bhf_[A-Za-z0-9]{30,}\b"),
    ("Private key", r"-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----"),
    ("Web Push VAPID private key", r"(?i)vapid[_-]?private[_-]?key\s*[:=]\s*['\"][A-Za-z0-9_\-]{40,}['\"]"),
    ("Hard-coded secret", r"(?i)\b(?:api[_-]?key|secret|password|passwd|auth[_-]?token)\b\s*[:=]\s*['\"][A-Za-z0-9_\-/+=]{24,}['\"]"),
]
COMPILED = [(name, re.compile(rx)) for name, rx in PATTERNS]
# Obvious placeholders are not secrets.
PLACEHOLDER = re.compile(r"(?i)x{6,}|your[_-]?(api|key|token)|example|dummy|placeholder|<[^>]+>|\.\.\.|changeme|redacted")
SKIP_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".mp3", ".mp4", ".wav", ".m4a",
                 ".woff", ".woff2", ".ttf", ".otf", ".pdf", ".zip", ".ico", ".lock"}
SKIP_NAMES = {"package-lock.json", "secret_scan.py"}


def find(text: str):
    hits = []
    for lineno, line in enumerate(text.splitlines(), 1):
        for name, rx in COMPILED:
            m = rx.search(line)
            if m and not PLACEHOLDER.search(m.group(0)):
                hits.append((lineno, name, m.group(0)[:6] + "…"))
    return hits


def skip(path: str) -> bool:
    p = Path(path)
    return p.suffix.lower() in SKIP_SUFFIXES or p.name in SKIP_NAMES or "node_modules" in p.parts


def report(found):
    lines = ["⛔ נחסם: נמצא מה שנראה כמו מפתח סודי. מפתחות נשמרים רק במשתני סביבה או בטופס המאובטח, לעולם לא בקוד."]
    for where, lineno, name, preview in found[:20]:
        lines.append(f"  {where}:{lineno}  {name}  ({preview})")
    print("\n".join(lines), file=sys.stderr)
    sys.exit(2)


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True).stdout


def scan_files(paths):
    found = []
    for path in paths:
        if skip(path) or not Path(path).is_file():
            continue
        try:
            text = Path(path).read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        found += [(path, *h) for h in find(text)]
    return found


def main():
    args = sys.argv[1:]
    if args[:1] == ["--all"]:
        found = scan_files(git("ls-files").splitlines())
    elif args[:1] == ["--files"]:
        found = scan_files(args[1:])
    elif args[:1] == ["--staged"]:
        found = []
        current = "?"
        for line in git("diff", "--cached", "-U0", "--no-color").splitlines():
            if line.startswith("+++ b/"):
                current = line[6:]
            elif line.startswith("+") and not line.startswith("+++") and not skip(current):
                found += [(current, *h) for h in find(line[1:])]
    else:
        try:
            data = json.load(sys.stdin)
        except ValueError:
            return
        tool = data.get("tool_input", {}) or {}
        path = tool.get("file_path", "?")
        if skip(path):
            return
        parts = [tool.get("content", ""), tool.get("new_string", "")]
        parts += [e.get("new_string", "") for e in tool.get("edits", []) or []]
        found = [(path, *h) for h in find("\n".join(p for p in parts if p))]
    if found:
        report(found)
    if args:
        print("✓ סריקת סודות: לא נמצא דבר")


if __name__ == "__main__":
    main()
