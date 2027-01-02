set -e
printf "file h%s.mp4\n" 0 1 2 3 > l.txt; printf "file keep/part%s.mp4\n" 1 2 3 >> l.txt
ffmpeg -nostdin -v error -y -f concat -safe 0 -i l.txt -c copy raw5.mp4
ffmpeg -nostdin -y -i mix5.wav -af "loudnorm=I=-14:TP=-1.5:LRA=14:print_format=json" -f null - 2>&1 | sed -n '/{/,/}/p' > ln5.json
P=$(python3 -c "import json;d=json.load(open('ln5.json'));print(f\"measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}\")")
ffmpeg -nostdin -v error -y -i raw5.mp4 -i mix5.wav -filter_complex "[0:v]ass=all5.ass:fontsdir=../fonts,format=yuv420p[v];[1:a]loudnorm=I=-14:TP=-1.5:LRA=14:$P:linear=true,alimiter=limit=.8:level=0,aresample=48000[a]" -map "[v]" -map "[a]" -r 30 -c:v libx264 -preset ${PRE:-veryfast} -crf 17 -maxrate 18M -bufsize 30M -c:a aac -b:a 256k -movflags +faststart -shortest savta5.mp4
