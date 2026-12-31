#!/usr/bin/env bash
# FreeLLMAPI on macOS — install, configure for Claude Code, verify.
# Run by Claude on David's Mac (through Remote Control). Idempotent: safe to re-run.
#
# What it does, in order:
#   1. Checks macOS >= 12, CPU type, Node.js and Claude Code.
#   2. Backs up ~/.claude and ~/.claude.json (nothing in them is changed afterwards).
#   3. Downloads the official desktop app (tashfeenahmed/freellmapi, latest release),
#      verifies Apple's signature, installs it in /Applications and opens it.
#   4. Reads the unified key from the local app and stores it in the macOS Keychain
#      (never printed, never written to a file).
#   5. Leaves on only the no-key providers that neither train on prompts nor hand them to volunteers.
#   6. Installs `claude-free`: runs Claude Code through FreeLLMAPI using the official
#      `npx freellmapi launch` (credentials only in that process's environment).
#   7. Real health check: one Anthropic-format request through the router.
#
# Steps: all | check | backup | install | key | keyless | wrapper | test
set -euo pipefail

STEP="${1:-all}"
REPO="tashfeenahmed/freellmapi"           # official upstream (Pendia/FreeLLMAPI is an older copy)
PORT=31415                                # desktop app's local port
BASE="http://127.0.0.1:${PORT}"
APP="/Applications/FreeLLMAPI.app"
KC_SERVICE="freellmapi-unified-key"
KEYLESS_OK="ovh"
BIN_DIR="$HOME/.local/bin"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

say()  { printf '• %s\n' "$*"; }
ok()   { printf '✓ %s\n' "$*"; }
fail() { printf '✗ %s\n' "$*" >&2; exit 1; }

json() { /usr/bin/python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }

session_token() {
  curl -fsS -X POST "$BASE/api/auth/desktop-session" -H 'content-type: application/json' -d '{}' | json 'd["token"]'
}
unified_key() { security find-generic-password -s "$KC_SERVICE" -a "$USER" -w 2>/dev/null; }

check() {
  [[ "$(uname -s)" == "Darwin" ]] || fail "זה לא מק"
  local major; major="$(sw_vers -productVersion | cut -d. -f1)"
  (( major >= 12 )) || fail "צריך מק או-אס 12 ומעלה (נמצא $(sw_vers -productVersion))"
  ok "מערכת: $(sw_vers -productVersion), מעבד: $(uname -m)"
  if command -v node >/dev/null; then ok "נוד: $(node -v)"; else say "נוד לא מותקן (נדרש לפקודת claude-free)"; fi
  if command -v claude >/dev/null; then ok "קלוד קוד: $(claude --version 2>/dev/null | head -1)"; else say "קלוד קוד לא נמצא בטרמינל"; fi
}

backup() {
  local dest="$HOME/Backups/claude-code-$(date +%Y%m%d-%H%M%S).tar.gz"
  mkdir -p "$HOME/Backups"
  local items=()
  [[ -e "$HOME/.claude" ]] && items+=(".claude")
  [[ -e "$HOME/.claude.json" ]] && items+=(".claude.json")
  if ((${#items[@]})); then
    # chat transcripts and plugin caches are never touched by this script (2+ GB), so they stay out
    tar -czf "$dest" --exclude .claude/projects --exclude .claude/plugins -C "$HOME" "${items[@]}"
    chmod 600 "$dest"
    ok "גיבוי הגדרות קלוד קוד: $dest"
  else
    say "אין הגדרות קלוד קוד קיימות לגבות"
  fi
}

install_app() {
  local arch; arch="$(uname -m)"; [[ "$arch" == "arm64" ]] || arch="x64"
  say "מוריד את הגרסה הרשמית האחרונה ($arch)"
  local url
  url="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" | ARCH="$arch" /usr/bin/python3 -c '
import json,os,sys
d=json.load(sys.stdin); a=os.environ["ARCH"]
c=[x["browser_download_url"] for x in d["assets"] if x["name"].endswith(".dmg") and a in x["name"]]
print(c[0] if c else "")')"
  [[ -n "$url" ]] || fail "לא נמצא קובץ התקנה למק בגרסה האחרונה"
  curl -fsSL -o "$WORK/app.dmg" "$url"
  local want got
  want="$(curl -fsSL "${url%/*}/SHA256SUMS.txt" | awk -v n="${url##*/}" '{sub(/^\*/,"",$2)} $2==n {print $1}')"
  got="$(shasum -a 256 "$WORK/app.dmg" | cut -d' ' -f1)"
  [[ -n "$want" && "$want" == "$got" ]] || fail "טביעת האצבע של הקובץ לא תואמת לפרסום הרשמי. עצרתי בלי להתקין"
  ok "טביעת האצבע של הקובץ תואמת לפרסום הרשמי"
  local mnt="$WORK/mnt"; mkdir -p "$mnt"
  hdiutil attach -nobrowse -quiet -mountpoint "$mnt" "$WORK/app.dmg"
  local src; src="$(find "$mnt" -maxdepth 1 -name '*.app' | head -1)"
  [[ -n "$src" ]] || { hdiutil detach -quiet "$mnt"; fail "אין אפליקציה בתוך קובץ ההתקנה"; }
  if codesign --verify --deep --strict "$src" 2>/dev/null && spctl -a -t exec "$src" 2>/dev/null; then
    ok "חתימה ואישור של אפל: תקינים"
  else
    hdiutil detach -quiet "$mnt"
    fail "האפליקציה לא חתומה או לא מאושרת על ידי אפל. עצרתי בלי להתקין"
  fi
  if [[ -d "$APP" ]]; then
    osascript -e 'quit app "FreeLLMAPI"' 2>/dev/null || true; sleep 2
    mv "$APP" "$WORK/old.app"
  fi
  ditto "$src" "$APP"
  hdiutil detach -quiet "$mnt"
  ok "הותקן: $APP (הנתונים ב־~/Library/Application Support/FreeLLMAPI נשמרים)"
  open -g "$APP"
  for _ in $(seq 1 60); do curl -fsS -o /dev/null "$BASE/" 2>/dev/null && break; sleep 1; done
  curl -fsS -o /dev/null "$BASE/" || fail "האפליקציה לא עלתה בכתובת $BASE"
  ok "המערכת רצה: $BASE"
}

store_key() {
  local tok key
  tok="$(session_token)" || fail "לא הצלחתי להתחבר לאפליקציה המקומית"
  key="$(curl -fsS "$BASE/api/settings/api-key" -H "authorization: Bearer $tok" | json 'd["apiKey"]')"
  [[ "$key" == freellmapi-* ]] || fail "המפתח המאוחד לא התקבל"
  security add-generic-password -U -s "$KC_SERVICE" -a "$USER" -l "FreeLLMAPI" -w "$key"
  ok "המפתח המאוחד נשמר במחזיק המפתחות של המק (לא מוצג ולא בקובץ)"
}

keyless() {
  # A new install switches every no-key provider on. Kilo logs prompts for training and AI Horde sends them
  # to volunteers' machines, so everything outside KEYLESS_OK is switched off.
  local tok p
  tok="$(session_token)"
  curl -fsS -o /dev/null -X POST "$BASE/api/keys/keyless-available/enable" -H "authorization: Bearer $tok"
  local rows='[k for k in (d if isinstance(d,list) else d.get("keys",[]))]'
  for p in $(curl -fsS "$BASE/api/keys" -H "authorization: Bearer $tok" | json '" ".join(sorted({k["platform"] for k in '"$rows"' if k["platform"] in ("kilo","aihorde","ovh","stackbilt","pollinations","sttai") or k.get("keyless")}))'); do
    [[ " $KEYLESS_OK " == *" $p "* ]] && continue
    curl -fsS -o /dev/null -X PATCH "$BASE/api/keys/platform/$p" -H "authorization: Bearer $tok" -H 'content-type: application/json' -d '{"enabled":false}'
    ok "כובה מטעמי פרטיות: $p"
  done
  curl -fsS "$BASE/api/keys" -H "authorization: Bearer $tok" | json '"ספקים פעילים: " + (", ".join(sorted({k["platform"] for k in '"$rows"' if k.get("enabled",True)})) or "-")'
}

wrapper() {
  mkdir -p "$BIN_DIR"
  cat > "$BIN_DIR/claude-free" <<EOF
#!/usr/bin/env bash
# Claude Code through FreeLLMAPI (free models). Regular \`claude\` is untouched.
set -euo pipefail
curl -fsS -o /dev/null "$BASE/" 2>/dev/null || { open -g "$APP"; sleep 5; }
FREELLMAPI_API_KEY="\$(security find-generic-password -s "$KC_SERVICE" -a "\$USER" -w)" \\
  exec npx -y freellmapi@latest launch --url "$BASE" "\$@"
EOF
  chmod 755 "$BIN_DIR/claude-free"
  if ! zsh -ic 'print -r -- $PATH' 2>/dev/null | tr ":" "\n" | grep -qxF "$BIN_DIR"; then
    printf '\n# FreeLLMAPI: claude-free\nexport PATH="%s:$PATH"\n' "$BIN_DIR" >> "$HOME/.zshrc"
  fi
  ok "פקודה חדשה: claude-free (קלוד קוד הרגיל לא שונה)"
}

health() {
  local key hdr body code via
  key="$(unified_key)" || fail "אין מפתח במחזיק המפתחות"
  hdr="$WORK/h"; body="$WORK/b"
  code="$(curl -sS -o "$body" -D "$hdr" -w '%{http_code}' "$BASE/v1/messages" \
    -H "x-api-key: $key" -H 'anthropic-version: 2023-06-01' -H 'content-type: application/json' \
    -d '{"model":"claude-sonnet-4-5","max_tokens":64,"messages":[{"role":"user","content":"Reply with exactly: OK"}]}')"
  via="$(grep -i '^x-routed-via:' "$hdr" | cut -d' ' -f2- | tr -d '\r' || true)"
  if [[ "$code" == "200" ]]; then
    ok "בדיקת תקינות עברה. ענה: ${via:-לא ידוע} → $(json '"".join(c.get("text","") for c in d.get("content",[]))[:60]' < "$body")"
  else
    printf '✗ בדיקת תקינות נכשלה (קוד %s): %s\n' "$code" "$(head -c 300 "$body")" >&2; return 1
  fi
}

case "$STEP" in
  check) check ;; backup) backup ;; install) install_app ;; key) store_key ;;
  keyless) keyless ;; wrapper) wrapper ;; test) health ;;
  all) check; backup; install_app; store_key; keyless; wrapper; health ;;
  *) fail "שלב לא מוכר: $STEP" ;;
esac
