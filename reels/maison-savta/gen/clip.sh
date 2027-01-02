# image -> video, Wan 2.2 I2V A14B distilled to 4 steps: bash clip.sh <shot> <seed> <frames> <w> <h>
set -e; k=$1; s=$2; H=https://huggingface.co; A=Abiray/Wan2.2-LightX2V-260412-4STEP-GGUF/resolve/main
mkdir -p m out; get(){ curl -sfL --retry 5 -o m/$2 "$H/$1"; }
get $A/high_noise_260412/wan2.2_i2v_A14b_high_noise_lightx2v_4step_720p_260412-Q4_K_M.gguf hi.gguf & get $A/low_noise_260412/wan2.2_i2v_A14b_low_noise_lightx2v_4step_720p_260412-Q4_K_M.gguf lo.gguf &
get city96/umt5-xxl-encoder-gguf/resolve/main/umt5-xxl-encoder-Q5_K_M.gguf t5.gguf & get Comfy-Org/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files/vae/wan_2.1_vae.safetensors vae.safetensors & wait
p=$(python3 -c "import json,sys;print(json.load(open('reels/maison-savta/gen/clips.json'))[sys.argv[1]])" "$k")
chmod +x sd-cli
time ./sd-cli -M vid_gen --diffusion-model m/lo.gguf --high-noise-diffusion-model m/hi.gguf --vae m/vae.safetensors --t5xxl m/t5.gguf -i reels/maison-savta/gen/out/${k}_$(python3 -c "import json,sys;print(json.load(open('reels/maison-savta/gen/picked.json'))[sys.argv[1]])" $k).png -p "$p" \
 --cfg-scale 1 --sampling-method euler --steps 2 --high-noise-steps 2 --flow-shift 5 -W $4 -H $5 --video-frames $3 --fps 16 --vae-tiling --mmap -t 4 -s $s -o out/$k.avi 2>&1 | (head -15; tail -60)
sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1 || true; ffmpeg -v error -y -i out/$k.avi -c:v libx264 -crf 12 -pix_fmt yuv420p out/${k}_14b_$s.mp4 && rm out/$k.avi; ls -la out
