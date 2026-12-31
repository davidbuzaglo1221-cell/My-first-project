#!/bin/bash
# Double-click on the Mac: starts the office (this computer only) and opens it in the browser.
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v node >/dev/null || { echo "חסרה במחשב תוכנה בשם נוד. כתוב לקלוד ונפתור את זה."; read -r; exit 1; }
if curl -s -o /dev/null http://localhost:4317; then open http://localhost:4317; exit 0; fi
[ -d node_modules/three ] || npm ci --silent || { echo "ההכנה הראשונה נכשלה. בדוק שיש אינטרנט ונסה שוב."; read -r; exit 1; }
(sleep 1; open http://localhost:4317) &
echo "המשרד פועל. כדי לסגור אותו, סוגרים את החלון הזה."; exec node server.js
