# one still per shot: bash still.sh <shot> <seed>
set -e; k=$1; s=$2; H=https://huggingface.co
mkdir -p m out; get(){ curl -sfL --retry 5 -o m/$2 "$H/$1"; }
get leejet/Z-Image-Turbo-GGUF/resolve/main/z_image_turbo-Q8_0.gguf z.gguf & get unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q6_K.gguf q.gguf & get Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors ae.safetensors & wait
p=$(python3 - "$k" <<'P'
import json,sys
d=json.load(open('reels/maison-savta/gen/stills.json'));t=d['shots'][sys.argv[1]].format(**d);print(t[0].upper()+t[1:]+d['L'])
P
)
chmod +x sd-cli; time ./sd-cli --diffusion-model m/z.gguf --vae m/ae.safetensors --llm m/q.gguf -p "$p" --cfg-scale 1.0 --steps 8 -W 576 -H 1024 -s $s -t 4 --diffusion-fa -o out/${k}_$s.png 2>&1 | tail -25
