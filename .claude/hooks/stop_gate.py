#!/usr/bin/env python3
"""Stop hook: a quality gate that runs when Claude is about to finish a turn.

Looks only at files changed in this session (since the commit recorded at session start,
plus uncommitted and untracked files). For every JS/TS project touched it runs the TypeScript
check and ESLint on the changed files, if that project's dependencies are installed (it never
installs: run .claude/hooks/preflight.sh for the full gate). It also scans changed files for
secrets. Results are cached by content hash, so an unchanged tree is not checked twice.

On failure: exit 2 makes Claude continue and fix the errors. If the gate already blocked once
in this turn (stop_hook_active), it only warns, so it can never loop.
"""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

TS_EXT = {".ts", ".tsx", ".mts", ".cts"}
LINT_EXT = TS_EXT | {".js", ".jsx", ".mjs", ".cjs"}
TIMEOUT = 150

try:
    data = json.load(sys.stdin)
except ValueError:
    data = {}
root = Path(os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd())


def git(*args):
    return subprocess.run(["git", *args], cwd=root, capture_output=True, text=True).stdout


gitdir = Path(git("rev-parse", "--git-dir").strip() or ".git")
if not gitdir.is_absolute():
    gitdir = root / gitdir
base_file = gitdir / "claude-session-base"
base = base_file.read_text().strip() if base_file.exists() else "HEAD"

changed = set(git("diff", "--name-only", base).split())
changed |= set(git("ls-files", "--others", "--exclude-standard").split())
files = sorted(f for f in changed if (root / f).is_file() and "node_modules" not in f)
if not files:
    sys.exit(0)

digest = hashlib.sha256()
for f in files:
    digest.update(f.encode())
    digest.update((root / f).read_bytes())
stamp = gitdir / "claude-gate-pass"
if stamp.exists() and stamp.read_text().strip() == digest.hexdigest():
    sys.exit(0)

problems = []

scan = subprocess.run([sys.executable, str(Path(__file__).with_name("secret_scan.py")), "--files", *files],
                      cwd=root, capture_output=True, text=True)
if scan.returncode == 2:
    problems.append(scan.stderr.strip())


def project_of(path: Path):
    for parent in path.parents:
        if parent == root.parent:
            return None
        if (parent / "package.json").exists() and parent != root:
            return parent
    return None


projects = {}
for f in files:
    p = root / f
    if p.suffix in LINT_EXT:
        proj = project_of(p)
        if proj:
            projects.setdefault(proj, []).append(p)

skipped = []
for proj, paths in projects.items():
    name = proj.relative_to(root)
    bin_dir = proj / "node_modules" / ".bin"
    if not bin_dir.exists():
        skipped.append(str(name))
        continue
    try:
        if any(p.suffix in TS_EXT for p in paths) and (proj / "tsconfig.json").exists() and (bin_dir / "tsc").exists():
            r = subprocess.run([str(bin_dir / "tsc"), "--noEmit", "-p", "."], cwd=proj,
                               capture_output=True, text=True, timeout=TIMEOUT)
            if r.returncode != 0:
                problems.append(f"✗ בדיקת TypeScript נכשלה ב-{name}:\n" + (r.stdout + r.stderr).strip()[:2500])
        eslint_cfg = any((proj / c).exists() for c in ("eslint.config.mjs", "eslint.config.js", ".eslintrc.json", ".eslintrc.cjs"))
        if eslint_cfg and (bin_dir / "eslint").exists():
            targets = [str(p) for p in paths if p.exists()]
            r = subprocess.run([str(bin_dir / "eslint"), "--no-warn-ignored", *targets], cwd=proj,
                               capture_output=True, text=True, timeout=TIMEOUT)
            if r.returncode != 0:
                problems.append(f"✗ בדיקת Lint נכשלה ב-{name}:\n" + (r.stdout + r.stderr).strip()[:2500])
    except subprocess.TimeoutExpired:
        skipped.append(f"{name} (חרג מזמן)")

if problems:
    msg = "שער האיכות מצא בעיות בשינויים של הסשן הזה:\n\n" + "\n\n".join(problems)
    if data.get("stop_hook_active"):
        print(msg + "\n\n(השער כבר עצר פעם אחת בתור הזה; לדווח לדוד בכנות שהבעיה פתוחה.)", file=sys.stderr)
        sys.exit(0)
    print(msg + "\n\nלתקן ולהריץ שוב לפני שמדווחים שהעבודה הושלמה.", file=sys.stderr)
    sys.exit(2)

stamp.write_text(digest.hexdigest())
if skipped:
    # Not a failure: dependencies are not installed in this container. Tell Claude, quietly.
    print(json.dumps({"systemMessage": "שער האיכות: תלויות לא מותקנות ב-" + ", ".join(skipped)
                      + " — בדיקת הקוד המלאה רצה דרך preflight.sh לפני מסירה."}, ensure_ascii=False))
sys.exit(0)
