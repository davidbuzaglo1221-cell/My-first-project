set -e
ffmpeg -nostdin -y -i mix2.wav -af "loudnorm=I=-14:TP=-1.5:LRA=14:print_format=json" -f null - 2>&1 | sed -n '/{/,/}/p' > ln2.json
P=$(python3 -c "import json;d=json.load(open('ln2.json'));print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -nostdin -v error -y -i raw2.mp4 -i mix2.wav -filter_complex "[0:v]ass=all2.ass:fontsdir=fonts,format=yuv420p[v];[1:a]loudnorm=I=-14:TP=-1.5:LRA=14:$P:linear=true,alimiter=limit=.8:level=0,aresample=48000[a]" -map "[v]" -map "[a]" -r 24 -c:v libx264 -preset veryfast -crf 19 -maxrate 13M -bufsize 20M -c:a aac -b:a 256k -movflags +faststart -t 47.25 savta2.mp4
