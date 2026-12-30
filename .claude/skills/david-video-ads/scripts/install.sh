#!/bin/bash
# Install or update the skill in ~/.claude/skills. An existing copy is backed up first.
# If the installed private brand file differs, it is kept, and the new one is put beside it as .new to merge by hand.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"; DST="$HOME/.claude/skills/david-video-ads"
[ "$SRC" = "$DST" ] && { echo "already running from the installed copy"; exit 0; }
B=references/brand-private.md; T=$(mktemp -d)
if [ -d "$DST" ]; then
  BK="$HOME/.claude/skill-backups/david-video-ads-$(date +%Y%m%d-%H%M%S)-$$"; mkdir -p "$(dirname "$BK")"; cp -R "$DST" "$BK"; echo "backup: $BK"
  [ -e "$DST/$B" ] && cp "$DST/$B" "$T/keep"
fi
mkdir -p "$DST"; cp -R "$SRC/." "$DST/"
if [ -e "$T/keep" ] && ! cmp -s "$T/keep" "$DST/$B"; then
  [ -e "$SRC/$B" ] && { cp "$SRC/$B" "$DST/$B.new"; echo "kept the approved brand file, review $DST/$B.new"; }
  cp "$T/keep" "$DST/$B"
fi
rm -rf "$T"
chmod +x "$DST"/scripts/*
[ -e "$DST/$B" ] || echo "WARNING: $B is missing"
bash "$DST/scripts/studio.sh"; echo "installed: $DST"
