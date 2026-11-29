#!/usr/bin/env bash
# Full pre-delivery gate for one project (or all JS projects with no argument):
# install deps if missing (npm ci), typecheck, lint, unit tests, production build, secret scan.
# Usage: bash .claude/hooks/preflight.sh [ascend|web|<dir>] [--no-build]
# Prints a Hebrew summary; exit code 1 if anything failed. Full logs: .git/preflight-logs/
set -u
root=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
cd "$root" || exit 1
logs="$(cd "$(git rev-parse --git-dir)" && pwd)/preflight-logs"; mkdir -p "$logs"
build=1; targets=()
for a in "$@"; do [ "$a" = "--no-build" ] && build=0 || targets+=("$a"); done
if [ ${#targets[@]} -eq 0 ]; then
  for d in */; do [ -f "$d/package.json" ] && targets+=("${d%/}"); done
fi

fail=0
row() { printf '  %-4s %-22s %s\n' "$1" "$2" "$3"; }
has_script() { node -e "process.exit(require('./package.json').scripts?.['$1']?0:1)" 2>/dev/null; }
step() { # $1 log-slug  $2 label  $3.. command
  local slug=$1 label=$2; shift 2
  local log="$logs/${proj//\//_}-$slug.log"
  if "$@" >"$log" 2>&1; then row "✓" "$label" ""; else row "✗" "$label" "(יומן: $log)"; tail -n 15 "$log" | sed 's/^/        /'; fail=1; fi
}

for proj in "${targets[@]}"; do
  echo "■ $proj"
  ( cd "$root/$proj" || exit 1
    if [ ! -d node_modules ]; then
      if [ -f package-lock.json ]; then
        if npm ci --no-audit --no-fund --loglevel=error >"$logs/${proj//\//_}-install.log" 2>&1; then row "✓" "התקנת תלויות" ""
        else # lock file out of sync with package.json: install without touching the lock, and say so
          row "!" "קובץ הנעילה לא מסונכרן" "(package-lock.json; מתקין ומשחזר אותו כמו שהיה)"
          cp package-lock.json "$logs/${proj//\//_}-package-lock.orig.json"
          step install "התקנת תלויות" npm install --no-audit --no-fund --loglevel=error
          cp "$logs/${proj//\//_}-package-lock.orig.json" package-lock.json
        fi
      else step install "התקנת תלויות" npm install --no-audit --no-fund --loglevel=error; fi
    fi
    if has_script typecheck; then step typecheck "TypeScript" npm run -s typecheck
    elif [ -f tsconfig.json ]; then step typecheck "TypeScript" npx --no-install tsc --noEmit -p .; fi
    has_script lint && step lint "Lint" npm run -s lint
    has_script test && step test "בדיקות יחידה" npm test --silent
    if [ $build -eq 1 ] && has_script build; then step build "בנייה לייצור" npm run -s build; fi
    exit $fail ) || fail=1
done

echo "■ אבטחה"
if python3 "$root/.claude/hooks/secret_scan.py" --all >/dev/null 2>"$logs/secrets.log"; then row "✓" "סריקת סודות" ""
else row "✗" "סריקת סודות" ""; sed 's/^/        /' "$logs/secrets.log"; fail=1; fi

[ $fail -eq 0 ] && echo "תוצאה: הכל עבר ✓" || echo "תוצאה: יש כשלים — לא מוסרים עד שמתקנים ✗"
exit $fail
