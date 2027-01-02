# image -> video, FastWan 2.2 TI2V 5B, three steps: bash clip5.sh <shot> <seed> <frames> <w> <h>
set -e; k=$1; s=$2; H=https://huggingface.co
mkdir -p m out; get(){ curl -sfL --retry 5 -o m/$2 "$H/$1"; }
get Green-Sky/FastWan2.2-TI2V-5B-FullAttn-GGUF/resolve/main/FastWan2.2-TI2V-5B-q8_0.gguf d.gguf & get city96/umt5-xxl-encoder-gguf/resolve/main/umt5-xxl-encoder-Q5_K_M.gguf t5.gguf &
get Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan2.2_vae.safetensors vae.safetensors & wait; ls -la m
p=$(python3 -c "import json,sys;print(json.load(open('reels/maison-savta/gen/clips.json'))[sys.argv[1]])" "$k")
chmod +x sd-cli
time ./sd-cli -M vid_gen --diffusion-model m/d.gguf --vae m/vae.safetensors --t5xxl m/t5.gguf -i $(ls reels/maison-savta/gen/out/${k}_*.png | head -1) -p "$p" \
 --sampling-method lcm --steps 3 --cfg-scale 1 --sigmas 1,0.757,0.522,0 -W $4 -H $5 --video-frames $3 --fps 24 --vae-tiling --vae-tile-size 256x256 -t 4 -s $s -o out/$k.avi 2>&1 | tail -60
sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1 || true; ffmpeg -v error -y -i out/$k.avi -c:v libx264 -crf 12 -pix_fmt yuv420p out/${k}_5b_$s.mp4 && rm out/$k.avi; ls -la out
