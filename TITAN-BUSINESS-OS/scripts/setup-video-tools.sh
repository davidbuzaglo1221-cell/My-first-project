#!/usr/bin/env bash
# Installs the free, local tools the video skills need. Safe to run again: it only adds what is missing.
# Linux cloud container (apt) and Apple Silicon Mac (Command Line Tools; Homebrew is not needed). Removes nothing, needs no key, costs nothing.
#   bash TITAN-BUSINESS-OS/scripts/setup-video-tools.sh          install what is missing
#   bash TITAN-BUSINESS-OS/scripts/setup-video-tools.sh --check  only report
# Other languages (optional, 574 MB): https://huggingface.co/ggerganov/whisper.cpp -> ggml-large-v3-turbo-q5_0.bin into the same folder.
set -euo pipefail
CHECK=${1:-}
MODELS="$HOME/.cache/whisper.cpp"; HE="$MODELS/ggml-ivrit-turbo-q5_0.bin"
HE_URL="https://huggingface.co/ivrit-ai/whisper-large-v3-turbo-ggml/resolve/main/ggml-model.bin"
MAC=0; [ "$(uname)" = Darwin ] && { MAC=1; export PATH="$HOME/.local/bin:$PATH"; }
has() { command -v "$1" >/dev/null 2>&1; }
SUDO=""; [ "$MAC" = 0 ] && [ "$(id -u)" != 0 ] && SUDO=sudo
heb() { has tesseract && tesseract --list-langs 2>/dev/null | grep -qx heb; }

if [ "$CHECK" != --check ]; then
  if [ "$MAC" = 1 ]; then
    for p in ffmpeg uv node clang; do has "$p" || { echo "חסר במק: $p"; exit 1; }; done
  else
    if ! has ffmpeg || ! heb; then
      $SUDO apt-get update -qq || true
      $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg tesseract-ocr tesseract-ocr-heb >/dev/null
    fi
    has uv || python3 -m pip install -q uv
  fi
  mkdir -p "$MODELS"
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  if ! has whisper-cli || { [ ! -s "$HE" ] && ! has whisper-quantize; }; then
      if has cmake; then CM=cmake; elif has uv; then CM="uv tool run -q cmake"; else python3 -m pip install -q cmake; CM=cmake; fi
      if [ "$MAC" = 1 ]; then BIN="$HOME/.local/bin"; J=$(sysctl -n hw.ncpu); else BIN=/usr/local/bin; J=$(nproc); fi
      mkdir -p "$BIN"
      git -c advice.detachedHead=false clone -q --depth 1 --branch v1.8.1 https://github.com/ggml-org/whisper.cpp "$T/w"
      $CM -S "$T/w" -B "$T/w/b" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF >/dev/null
      $CM --build "$T/w/b" -j "$J" >/dev/null 2>&1
      Q=$(find "$T/w/b/bin" -name 'whisper-quantize' -o -name 'quantize' | head -1)
      $SUDO install "$T/w/b/bin/whisper-cli" "$BIN/whisper-cli"
      $SUDO install "$Q" "$BIN/whisper-quantize"
  fi
  if [ ! -s "$HE" ]; then
    curl -fsSL --retry 3 -o "$T/he.bin" "$HE_URL"
    if has whisper-quantize; then whisper-quantize "$T/he.bin" "$T/q.bin" q5_0 >/dev/null 2>&1; mv "$T/q.bin" "$HE"
    else mv "$T/he.bin" "$HE"; fi   # full size (1.6 GB) works the same, only bigger
  fi
fi

MISS=0
row() { if eval "$2"; then echo "✓ $1"; else echo "✗ $1"; MISS=1; fi; }
row "עיבוד וידאו וקול"            'has ffmpeg && has ffprobe'
row "מנהל סביבות פייתון"          'has uv'
row "מנוע התנועה (נוד)"           'has node'
row "תמלול מקומי"                 'has whisper-cli'
row "מודל דיבור בעברית"           '[ -s "$HE" ]'
[ "$MAC" = 1 ] || row "קריאת כיתוב בעברית מהמסך" 'heb'
exit $MISS
