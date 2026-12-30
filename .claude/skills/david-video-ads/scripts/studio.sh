#!/bin/bash
# studio.sh             create the studio folder in the home directory (never overwrites)
# studio.sh NAME        add a project, for example: studio.sh clone-barber
# studio.sh --tools     write what is installed to logs/tools.md
set -euo pipefail
S="${DAVID_STUDIO:-$HOME/DAVID-VIDEO-STUDIO}"
mkdir -p "$S"/{projects,references,templates,logs}
[ -e "$S/logs/videos.csv" ] || echo 'date,project,version,brand,format,hook,opening_shot,ending_line,call_to_action,engine_route,cost,views,follows,profile_visits,booking_conversations,clients,variant_of,what_changed' > "$S/logs/videos.csv"
[ -e "$S/logs/approved.md" ] || printf '# מה דוד אישר\n\n| תאריך | מה | פרויקט וגרסה |\n|---|---|---|\n' > "$S/logs/approved.md"

if [ "${1:-}" = "--tools" ]; then
  app() { # name, bundle
    local p="/Applications/$2" v
    if [ -d "$p" ]; then
      v=$(defaults read "$p/Contents/Info" CFBundleShortVersionString 2>/dev/null || echo "?")
      echo "| $1 | installed | $v |"
    else echo "| $1 | missing | |"; fi
  }
  {
    echo "# Free tools, checked $(date +%d.%m.%Y)"; echo; echo "| Tool | Status | Version |"; echo "|---|---|---|"
    app "CapCut" "CapCut.app"
    app "DaVinci Resolve" "DaVinci Resolve/DaVinci Resolve.app"
    f=$(command -v ffmpeg || ls /opt/homebrew/bin/ffmpeg /usr/local/bin/ffmpeg 2>/dev/null | head -1 || true)
    if [ -n "$f" ]; then echo "| FFmpeg | installed, $f | $("$f" -version | head -1 | cut -d' ' -f3) |"; else echo "| FFmpeg | missing | |"; fi
    echo; echo "Free disk: $(df -h "$HOME" | tail -1 | awk '{print $4}')"
  } | tee "$S/logs/tools.md"
elif [ -n "${1:-}" ]; then
  case "$1" in *[!a-z0-9-]*) echo "use small English letters, digits and - only"; exit 1;; esac
  P="$S/projects/$1"
  mkdir -p "$P"/{brief,raw,references,anchors,generated,versions,final,rerun}
  [ -e "$P/versions/changes.md" ] || printf '# %s\n\n| גרסה | מאיזו גרסה | מה השתנה | מה דוד אמר |\n|---|---|---|---|\n' "$1" > "$P/versions/changes.md"
  echo "$P"
else echo "$S"; fi
