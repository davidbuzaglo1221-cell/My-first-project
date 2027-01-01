id=$1; slug=$(python3 -c "import json;print(json.load(open('cat.json'))['$id'][0])")
curl -s -L -m 15 -A 'Mozilla/5.0' "https://mixkit.co/free-stock-video/$slug-$id/" -o d/$id.html
lic=$(grep -o 'data-license="video[A-Za-z]*"' d/$id.html | sort | uniq -c | sort -rn | head -1 | tr -s ' ')
for r in 1080 720; do [ -s c/$id.mp4 ] && break; curl -s -f -m 60 "https://assets.mixkit.co/videos/$id/$id-$r.mp4" -o c/$id.mp4; done
echo "$id $slug |$lic | $(ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate:format=duration -of csv=p=0 c/$id.mp4 2>&1 | tr '\n' ' ')"
