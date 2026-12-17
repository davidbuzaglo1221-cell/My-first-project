#!/usr/bin/env bash
# Copies David's generic agents and routing skills into ~/.claude (all projects on this computer).
# Backs up anything it would replace. Safe to run again.
set -euo pipefail
R="$(cd "$(dirname "$0")/../.." && pwd)"; H="$HOME/.claude"; B="$H/backups/titan-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$H/agents" "$H/skills" "$B"
[ -f "$H/CLAUDE.md" ] && cp "$H/CLAUDE.md" "$B/" && grep -q "Global rules for David" "$H/CLAUDE.md" || { cat "$R/TITAN-BUSINESS-OS/global-setup/CLAUDE.md" >> "$H/CLAUDE.md"; }
for a in scout researcher architect builder reviewer; do
  [ -f "$H/agents/$a.md" ] && cp "$H/agents/$a.md" "$B/"; cp "$R/.claude/agents/$a.md" "$H/agents/"; done
for s in model-router ponytail graphify web-design-guidelines karpathy-guidelines systematic-debugging; do
  [ -d "$H/skills/$s" ] && cp -r "$H/skills/$s" "$B/"; rm -rf "$H/skills/$s"; cp -r "$R/.claude/skills/$s" "$H/skills/"; done
command -v graphify >/dev/null || python3 -m pip install --user -q graphifyy==0.9.130 || echo "graphify engine not installed (pip missing)"
echo "installed into $H (backup: $B)"
