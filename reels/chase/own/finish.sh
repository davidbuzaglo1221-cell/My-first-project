# הרכבה סופית: bash finish.sh <תיקיית פריימים> <קובץ יציאה>
H=$(cd "$(dirname "$0")"; pwd); W=$(mktemp -d)
python3 $H/sound.py $W/a.wav >/dev/null
L=$(ffmpeg -hide_banner -i $W/a.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | python3 -c "import sys,json;s=sys.stdin.read();d=json.loads(s[s.rindex('{'):s.rindex('}')+1]);print(':'.join(f'measured_{a}={d[b]}' for a,b in [('I','input_i'),('TP','input_tp'),('LRA','input_lra'),('thresh','input_thresh')]))")
ffmpeg -v error -y -framerate 24 -i $1/%05d.ppm -i $W/a.wav -vf "hqdn3d=1.2:1.2:2.5:2.5,scale=1080:1920:flags=lanczos,unsharp=5:5:0.45:5:5:0,noise=c0s=5:c0f=t,format=yuv420p" -af "loudnorm=I=-14:TP=-1.5:LRA=11:$L,aresample=48000" -c:v libx264 -preset medium -crf 17 -c:a aac -b:a 256k -shortest -movflags +faststart $2
