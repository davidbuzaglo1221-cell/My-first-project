# Quality gates (hooks)

Wired in `.claude/settings.json`. All are local, free and fast; none installs anything except `preflight.sh`.

| Event | Script | What it does | Blocks? |
|---|---|---|---|
| SessionStart | `session_start.sh` | records the starting commit in `.git/claude-session-base` | never |
| PreToolUse Write/Edit | `secret_scan.py` | refuses to write an API key, token or private key into a file | yes, on a secret |
| PreToolUse Bash | `guard_commit.py` | scans what a `git commit` is about to save for secrets | yes, on a secret |
| PostToolUse Write/Edit | `check_file.py` | syntax check of the edited JSON / JS / Python / shell file (<1s) | sends the error back to fix |
| Stop | `stop_gate.py` | TypeScript + ESLint on files changed this session (when deps are installed), secret scan; cached by content hash; never loops | once per turn |
| manual | `preflight.sh [project] [--no-build]` | full delivery gate: install, typecheck, lint, tests, build, secret scan, Hebrew summary | exit 1 on failure |

Restore the previous behaviour: copy `.claude/backups/settings.before-2026-11-29.json` over `.claude/settings.json` (or remove the `"hooks"` block). Nothing else depends on these scripts.
