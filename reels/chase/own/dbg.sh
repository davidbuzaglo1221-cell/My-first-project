# צילום בדיקה מכל הצדדים
D=/tmp/claude-0/s/284270573561/scratchpad/chase; cd $D; rm -rf dv; i=0
for c in "$@"; do mkdir -p dv/$i; DEX=${X:-5} DBG=$c OMP_NUM_THREADS=2 ./rt ${F:-20} $((${F:-20}+1)) 1 ${W:-540} ${N:-12} dv/$i 2>/dev/null & i=$((i+1)); [ $((i%2)) = 0 ] && wait; done; wait
ffmpeg -v error -y -pattern_type glob -i 'dv/*/*.ppm' -vf "crop=iw:iw*${A:-0.8},tile=${T:-3x2}" -frames:v 1 dbg.jpg
