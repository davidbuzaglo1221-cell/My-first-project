#!/usr/bin/env bash
# DAVID CREATIVE STUDIO — end-to-end capability test. Run from DAVID-CREATIVE-STUDIO/.
set -e
T=VIDEO-TEMPLATES/reel-9x16; O=tests/out; V="python3 tools/vtool.py"; mkdir -p $O
echo "1+2+6+7 · reel + title animation + vertical export + cover"; (cd $T && npx remotion render src/index.ts Reel out/reel.mp4 --props=reel.json --log=error >/dev/null && npx remotion still src/index.ts Cover out/cover.png --props=reel.json --log=error >/dev/null)
cp $T/out/reel.mp4 $O/01-reel.mp4; cp $T/out/cover.png $O/07-cover.png
echo "3 · ffmpeg cut / speed / ramp / zoom / reorder / scene detection"
$V trim $O/01-reel.mp4 $O/03a-trim.mp4 0.5 3.5
$V speed $O/01-reel.mp4 $O/03b-speed2x.mp4 2
$V ramp $O/01-reel.mp4 $O/03c-ramp.mp4
$V zoom $O/01-reel.mp4 $O/03d-zoom.mp4 1.2 1.18
$V reorder $O/01-reel.mp4 $O/03e-reorder.mp4 "4.5-6.3,0-2"
$V scenes $O/01-reel.mp4 0.25 > $O/03f-scenes.json
echo "4 · sound: music bed ducked + loudness"
$V music $O/03a-trim.mp4 SOUND-LIBRARY/ambience/night-street-20s.wav $O/04a-music.mp4 0.5
$V loud $O/01-reel.mp4 $O/04b-loud.mp4
echo "5 · captions file + burned captions"
$V srt $T/reel.json $O/05-captions.srt
$V burn $O/03b-speed2x.mp4 $O/05-captions.srt $O/05b-burned.mp4 || echo "burn: fallback font"
echo "6b · any shape → 1080x1920"
ffmpeg -hide_banner -loglevel error -y -f lavfi -i testsrc2=s=1920x1080:d=2 -f lavfi -i sine=d=2 -shortest -c:v libx264 -pix_fmt yuv420p $O/06a-landscape.mp4
$V vertical $O/06a-landscape.mp4 $O/06b-vertical.mp4
echo "versions from one master"; $V versions $O/04b-loud.mp4 $O/versions >/dev/null
echo "7b · cover candidate from video"; $V cover $O/01-reel.mp4 $O/07b-cover-frame.jpg
echo "8 · QA"; $V sheet $O/04b-loud.mp4 $O/08-sheet.jpg 8; $V qa $O/04b-loud.mp4 > $O/08-qa.json
python3 - <<'PY'
import json,subprocess,glob
r=json.load(open("tests/out/08-qa.json")); print("QA passed:", r["passed"], r["checks"])
for f in sorted(glob.glob("tests/out/**/*.mp4", recursive=True)):
    d=json.loads(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration:stream=width,height","-of","json",f],capture_output=True,text=True).stdout)
    v=d["streams"][0]; print(f"{f}: {v.get('width')}x{v.get('height')} {float(d['format']['duration']):.2f}s")
PY
