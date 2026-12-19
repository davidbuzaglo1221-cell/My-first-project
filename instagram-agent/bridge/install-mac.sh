#!/bin/bash
# Installs the local brain on a Mac: Ollama + the model + the bridge, started automatically at login.
# Everything is free and open source. Nothing listens on the network; the bridge only calls out.
set -e
AGENT_URL="__ORIGIN__"
BRIDGE_TOKEN="__TOKEN__"
MODEL="${MODEL:-__MODEL__}"
DIR="$HOME/.david-ig-agent"
mkdir -p "$DIR"

echo "1/4 אולמה"
if ! command -v ollama >/dev/null 2>&1 && [ ! -d /Applications/Ollama.app ]; then
  curl -fsSL -o /tmp/Ollama.zip https://ollama.com/download/Ollama-darwin.zip
  unzip -qo /tmp/Ollama.zip -d /Applications && rm /tmp/Ollama.zip
fi
open -ga Ollama || true
for i in $(seq 1 30); do curl -fs http://127.0.0.1:11434/api/tags >/dev/null && break; sleep 1; done
OLLAMA_BIN="$(command -v ollama || echo /Applications/Ollama.app/Contents/Resources/ollama)"

echo "2/4 המודל $MODEL (הורדה חד-פעמית)"
"$OLLAMA_BIN" pull "$MODEL"

echo "3/4 נוד"
NODE="$(command -v node || true)"
if [ -z "$NODE" ]; then
  if command -v brew >/dev/null 2>&1; then brew install node; NODE="$(command -v node)";
  else echo "צריך נוד: https://nodejs.org"; exit 1; fi
fi

echo "4/4 הגשר"
curl -fsSL "$AGENT_URL/bridge.mjs" -o "$DIR/bridge.mjs"
PLIST="$HOME/Library/LaunchAgents/com.david.igagent.bridge.plist"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.david.igagent.bridge</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DIR/bridge.mjs</string></array>
  <key>EnvironmentVariables</key><dict>
    <key>AGENT_URL</key><string>$AGENT_URL</string>
    <key>BRIDGE_TOKEN</key><string>$BRIDGE_TOKEN</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$DIR/bridge.log</string>
  <key>StandardErrorPath</key><string>$DIR/bridge.log</string>
</dict></plist>
PL
chmod 600 "$PLIST"
launchctl unload "$PLIST" 2>/dev/null || true
launchctl load "$PLIST"
echo "מוכן. המוח מחובר — אפשר לחזור ללוח הבקרה."
