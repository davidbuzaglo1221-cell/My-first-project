#!/usr/bin/env bash
# SessionStart: remember the commit this session started from, so the stop gate checks only
# this session's changes. Silent, instant, writes only inside .git (never committed).
cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0
gitdir=$(git rev-parse --git-dir 2>/dev/null) || exit 0
[ -f "$gitdir/claude-session-base" ] || git rev-parse HEAD > "$gitdir/claude-session-base" 2>/dev/null
exit 0
