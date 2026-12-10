#!/usr/bin/env bash
# Reinstalls every plugin declared in .claude/settings.json (extraKnownMarketplaces + enabledPlugins)
# into the local Claude Code config, keeping each plugin's on/off state exactly as the settings file says.
# Cloud containers start with an empty ~/.claude, so this runs from the environment setup script.
# Idempotent: already-installed marketplaces and plugins are skipped.
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT" || exit 0
SETTINGS=.claude/settings.json
command -v claude >/dev/null 2>&1 || { echo "titan-plugins: claude CLI not found, skipping"; exit 0; }
command -v jq >/dev/null 2>&1 || { echo "titan-plugins: jq not found, skipping"; exit 0; }
[ -f "$SETTINGS" ] || exit 0

BACKUP="$(mktemp)"
cp "$SETTINGS" "$BACKUP"
trap 'cp "$BACKUP" "$SETTINGS"; rm -f "$BACKUP"' EXIT

known="$(claude plugin marketplace list 2>/dev/null)"
jq -r '.extraKnownMarketplaces // {} | to_entries[] | "\(.key)\t\(.value.source.source)\t\(.value.source.repo // .value.source.path // .value.source.url)"' "$BACKUP" |
while IFS=$'\t' read -r name kind src; do
  echo "$known" | grep -q "> $name\$" && continue
  if [ "$kind" = directory ]; then
    case "$src" in /*) [ -d "$src" ] || src="$ROOT/.claude/titan-plugins" ;; *) src="$ROOT/${src#./}" ;; esac
  fi
  claude plugin marketplace add "$src" --scope project >/dev/null 2>&1 \
    && echo "titan-plugins: marketplace $name ok" || echo "titan-plugins: marketplace $name FAILED"
done

installed="$(claude plugin list 2>/dev/null)"
jq -r '.enabledPlugins // {} | keys[]' "$BACKUP" | while read -r id; do
  echo "$installed" | grep -q "> $id\$" && continue
  claude plugin install "$id" --scope project >/dev/null 2>&1 \
    && echo "titan-plugins: $id ok" || echo "titan-plugins: $id FAILED"
done
exit 0
