# repo dest files...
r=$1; d=$2; shift 2
for f in "$@"; do mkdir -p "$d/$(dirname $f)"; [ -s "$d/$f" ] && continue
 for i in 1 2 3 4 5 6; do curl -sfL -C - -o "$d/$f.part" "https://huggingface.co/$r/resolve/main/$f" && mv "$d/$f.part" "$d/$f" && break; sleep 25; done; [ -s "$d/$f" ] || echo "FAIL $f"; done; echo "done $d"
