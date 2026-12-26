cd /tmp/claude-0/s/480512651510/scratchpad
N=$(v/bin/python -c "import json;print(int(json.load(open('gem/t.json'))['DUR']*24))")
f5/bin/python gem/mix.py
for k in 0 1 2 3 4 5 6 7; do echo "gem/p$k.mp4 $((N*k/8)) $((N*(k+1)/8))"; done | xargs -P 4 -L 1 v/bin/python gem/film.py
for k in 0 1 2 3 4 5 6 7; do echo "file 'p$k.mp4'"; done > gem/l.txt
ffmpeg -v error -y -f concat -safe 0 -i gem/l.txt -i gem/final.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart gem/out.mp4 && echo OK
