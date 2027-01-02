set -e
ffmpeg -nostdin -v error -y -f concat -safe 0 -i l6.txt -c copy raw6.mp4
ffmpeg -nostdin -y -i mix6.wav -af "loudnorm=I=-14:TP=-1.5:LRA=14:print_format=json" -f null - 2>&1 | sed -n '/{/,/}/p' > ln6.json
P=$(python3 -c "import json;d=json.load(open('ln6.json'));print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -nostdin -v error -y -i raw6.mp4 -i mix6.wav -filter_complex "[0:v]ass=all6.ass:fontsdir=../fonts,format=yuv420p[v];[1:a]loudnorm=I=-14:TP=-1.5:LRA=14:$P:linear=true,alimiter=limit=.8:level=0,aresample=48000[a]" -map "[v]" -map "[a]" -r 30 -c:v libx264 -preset ${PRE:-veryfast} -crf 17 -maxrate 18M -bufsize 30M -c:a aac -b:a 256k -movflags +faststart -shortest savta6.mp4
