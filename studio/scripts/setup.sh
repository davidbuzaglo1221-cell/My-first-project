#!/usr/bin/env bash
# TITAN AI Studio — idempotent installer for a fresh cloud container (or a Linux PC).
#   bash studio/scripts/setup.sh            # core: ComfyUI + comfy-mcp + image/enhance models (~13 GB)
#   bash studio/scripts/setup.sh --gpu-video # also Wan 2.2 5B + 14B Lightning models (needs an NVIDIA GPU, ~60 GB)
# Everything is free and open source. Nothing here spends credits.
set -euo pipefail
E="${COMFY_ENV_DIR:-/home/user/comfy-env}"
V="$E/venv"; C="$E/ComfyUI"; M="$C/models"; H=https://huggingface.co
mkdir -p "$E"
say(){ echo "[setup] $*"; }

# 1. Python env + official tools
[ -x "$V/bin/python" ] || python3 -m venv "$V"
"$V/bin/pip" -q install --upgrade pip
"$V/bin/pip" -q install "comfy-cli>=1.14.0" comfy-mcp
if ! "$V/bin/python" -c "import torch" 2>/dev/null; then
  say "installing torch"
  if command -v nvidia-smi >/dev/null; then "$V/bin/pip" -q install torch torchvision torchaudio
  else "$V/bin/pip" -q install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu \
       || "$V/bin/pip" -q install torch torchvision torchaudio; fi
fi

# 2. ComfyUI workspace (comfy-cli) + custom nodes (Apache-2.0 / MIT)
if [ ! -f "$C/main.py" ]; then
  say "installing ComfyUI"
  GPU=--cpu; command -v nvidia-smi >/dev/null && GPU=--nvidia
  "$V/bin/comfy" --skip-prompt --workspace "$C" install --skip-torch-or-directml $GPU
fi
"$V/bin/comfy" --skip-prompt set-default "$C" >/dev/null
for r in city96/ComfyUI-GGUF Fannovel16/ComfyUI-Frame-Interpolation; do
  d="$C/custom_nodes/${r#*/}"; [ -d "$d" ] || git clone -q --depth 1 "https://github.com/$r.git" "$d"
done
"$V/bin/pip" -q install -r "$C/custom_nodes/ComfyUI-GGUF/requirements.txt" \
  -r "$C/custom_nodes/ComfyUI-Frame-Interpolation/requirements-no-cupy.txt"

# 3. Free-GPU client (Hugging Face ZeroGPU Spaces)
[ -x "$E/hfvenv/bin/python" ] || python3 -m venv "$E/hfvenv"
"$E/hfvenv/bin/pip" -q install gradio_client fish-audio-sdk
# Studio's own ComfyUI node (Fish Audio narration, free model only) — lives in the repo
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
[ -e "$C/custom_nodes/fish_audio_tts" ] || ln -s "$REPO/studio/comfy_nodes/fish_audio_tts" "$C/custom_nodes/fish_audio_tts"

# 4. Models
get(){ [ -s "$1" ] || { say "download $(basename "$1")"; mkdir -p "$(dirname "$1")"; curl -sSL --retry 4 -o "$1.part" "$2" && mv "$1.part" "$1"; }; }
# Image: Z-Image-Turbo (Apache-2.0) as Q8 GGUF — best photoreal quality that still runs on CPU
get "$M/diffusion_models/z-image-turbo-Q8_0.gguf" "$H/unsloth/Z-Image-Turbo-GGUF/resolve/main/z-image-turbo-Q8_0.gguf"
get "$M/text_encoders/qwen_3_4b_fp8_mixed.safetensors" "$H/Comfy-Org/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b_fp8_mixed.safetensors"
get "$M/vae/ae.safetensors" "$H/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors"
# Enhance: Real-ESRGAN x2 (BSD-3) + RIFE 4.7 (MIT)
get "$M/upscale_models/RealESRGAN_x2.pth" "$H/ai-forever/Real-ESRGAN/resolve/main/RealESRGAN_x2.pth"
get "$C/custom_nodes/ComfyUI-Frame-Interpolation/ckpts/rife/rife47.pth" "$H/marduk191/rife/resolve/main/rife47.pth"

if [ "${1:-}" = "--gpu-video" ]; then
  R=$H/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files
  get "$M/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors" "$H/Comfy-Org/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors"
  get "$M/vae/wan2.2_vae.safetensors" "$R/vae/wan2.2_vae.safetensors"
  get "$M/vae/wan_2.1_vae.safetensors" "$R/vae/wan_2.1_vae.safetensors"
  get "$M/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors" "$R/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors"
  for n in high low; do
    get "$M/diffusion_models/wan2.2_i2v_${n}_noise_14B_fp8_scaled.safetensors" "$R/diffusion_models/wan2.2_i2v_${n}_noise_14B_fp8_scaled.safetensors"
    get "$M/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_${n}_noise.safetensors" "$R/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_${n}_noise.safetensors"
  done
fi

# 5. Start ComfyUI (CPU unless an NVIDIA GPU exists) and check it
if ! curl -s -m 2 http://127.0.0.1:8188/system_stats >/dev/null; then
  ARGS="--listen 127.0.0.1 --port 8188"; command -v nvidia-smi >/dev/null || ARGS="$ARGS --cpu --cache-none"
  nohup "$V/bin/python" "$C/main.py" $ARGS > "$E/comfyui.log" 2>&1 &
  for _ in $(seq 1 60); do curl -s -m 2 http://127.0.0.1:8188/system_stats >/dev/null && break; sleep 3; done
fi
curl -s -m 5 http://127.0.0.1:8188/system_stats >/dev/null && say "ComfyUI is up on 127.0.0.1:8188" || say "ComfyUI did not start: see $E/comfyui.log"
