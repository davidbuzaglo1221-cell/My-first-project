#!/usr/bin/env bash
# Fetch the three free models (520 MB) and a private Python environment. Once per container.
set -euo pipefail
D="${PHOTO3D_HOME:-$HOME/.cache/photo3d}"; mkdir -p "$D"
[ -x "$D/venv/bin/python" ] || uv venv -q "$D/venv"
VIRTUAL_ENV="$D/venv" uv pip install -q onnxruntime opencv-python-headless numpy
get() { [ -s "$D/$1" ] || { curl -sfL --retry 3 -o "$D/$1.part" "https://huggingface.co/$2" && mv "$D/$1.part" "$D/$1"; }; }
get depth.onnx onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx & a=$!
get lama.onnx Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx & b=$!
get matte.onnx onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/model.onnx & c=$!
wait $a; wait $b; wait $c
echo "ready: $D"
