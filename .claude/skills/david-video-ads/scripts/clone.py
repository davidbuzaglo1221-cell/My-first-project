#!/usr/bin/env python3
"""Join two locked-tripod takes into one frame with a soft vertical mask. Free, local (needs ffmpeg).

One long clip holding both takes:
  clone.py long.mov --left-start 5 --right-start 31 --seconds 12 -o out_v01.mp4
Two clips:
  clone.py left.mov --right right.mov --left-start 2 --right-start 3 --seconds 12 -o out_v01.mp4

--left  is the take where David stands on the LEFT of the frame, --right the one where he sits on the RIGHT.
--line  where the middle line is, 0 to 1 of the width.  --feather  soft edge, in output pixels.
--sound both|left|right
"""
import argparse, os, subprocess, sys

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("left"); p.add_argument("--right")
    p.add_argument("--left-start", type=float, default=0); p.add_argument("--right-start", type=float, default=0)
    p.add_argument("--seconds", type=float, required=True)
    p.add_argument("--line", type=float, default=0.5); p.add_argument("--feather", type=int, default=40)
    p.add_argument("--size", default="1080x1920"); p.add_argument("--fps", type=int, default=30)
    p.add_argument("--sound", choices=["both", "left", "right"], default="both")
    p.add_argument("-o", "--out", required=True)
    a = p.parse_args()
    if os.path.exists(a.out):
        sys.exit(f"{a.out} already exists. Raise the version number, versions are never overwritten.")
    if not 0 < a.line < 1:
        sys.exit("--line must be between 0 and 1")
    w, h = map(int, a.size.split("x"))
    right = a.right or a.left
    for f in {a.left, right}:
        if not os.path.exists(f):
            sys.exit(f"not found: {f}")
        streams = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type",
                                  "-of", "csv=p=0", f], capture_output=True, text=True).stdout
        if "audio" not in streams:
            sys.exit(f"{f} has no sound track, record with sound or add a silent one")
        length = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                       "-of", "csv=p=0", f], capture_output=True, text=True).stdout)
        for start in ([a.left_start] if f == a.left else []) + ([a.right_start] if f == right else []):
            if start + a.seconds > length + 0.05:
                sys.exit(f"{f} is {length:.1f}s long, cannot take {a.seconds}s from {start}s")
    f = max(a.feather, 1)
    x0 = w * a.line - f / 2
    fit = f"fps={a.fps},scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,format=gbrp"
    ramp = f"clip((X-{x0})/{f}*255,0,255)"
    mask = f"color=black:s={w}x{h}:r={a.fps},format=gbrp,trim=end_frame=1,geq=r='{ramp}':g='{ramp}':b='{ramp}',loop=-1:1:0"
    snd = {"both": "[0:a][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]",
           "left": "[0:a]anull[a]", "right": "[1:a]anull[a]"}[a.sound]
    graph = f"[0:v]{fit}[l];[1:v]{fit}[r];{mask}[m];[l][r][m]maskedmerge,format=yuv420p[v];{snd}"
    t = str(a.seconds)
    subprocess.run(["ffmpeg", "-v", "error", "-n", "-ss", str(a.left_start), "-t", t, "-i", a.left,
                    "-ss", str(a.right_start), "-t", t, "-i", right, "-filter_complex", graph,
                    "-map", "[v]", "-map", "[a]", "-t", t, "-c:v", "libx264", "-crf", "17", "-preset", "medium",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", a.out], check=True)
    print(a.out)

if __name__ == "__main__":
    main()
