"""vtool — the studio's FFmpeg toolbox (one file, no dependencies beyond ffmpeg/ffprobe).

  python3 vtool.py probe   IN
  python3 vtool.py trim    IN OUT START END            # frame-accurate cut (re-encode)
  python3 vtool.py speed   IN OUT FACTOR                # 2.0 = twice as fast (audio pitch kept)
  python3 vtool.py ramp    IN OUT                       # speed ramp: normal → 2.5x → normal (the "barber cut" ramp)
  python3 vtool.py scenes  IN [THRESH]                  # shot-change times (scene detection)
  python3 vtool.py reorder IN OUT "a-b,c-d,..."         # rebuild a cut from time ranges in any order
  python3 vtool.py zoom    IN OUT T [SCALE]             # punch-in zoom at time T for 0.4 s
  python3 vtool.py vertical IN OUT                      # any shape → 1080x1920 (subject centered, blurred fill)
  python3 vtool.py music   IN MUSIC OUT [VOL]           # add a music bed, ducked under existing speech
  python3 vtool.py srt     REEL_JSON OUT.srt            # captions file from a reel.json (scene timing)
  python3 vtool.py burn    IN SRT OUT                   # burn captions (Hebrew, RTL font)
  python3 vtool.py loud    IN OUT                       # loudness to -14 LUFS, true peak -1 dB (Reels/TikTok)
  python3 vtool.py versions IN OUTDIR                   # 3 versions from one master: full, 7 s teaser, loop cut
  python3 vtool.py cover   IN OUT.jpg                   # sharpest bright frame as a cover candidate
  python3 vtool.py sheet   IN OUT.jpg [N]               # contact sheet of N frames for review
  python3 vtool.py qa      IN                           # pass/fail report: size, fps, audio, loudness, black/silence
"""
import json, subprocess, sys, os, re

FF = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
ENC = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "192k"]


def run(cmd, capture=False):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"ffmpeg failed: {' '.join(cmd[:6])}…\n{r.stderr[-800:]}")
    return r.stderr if capture else r.stdout


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                          "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
                          "-of", "json", path], capture_output=True, text=True).stdout
    return json.loads(out)


def dur(path):
    return float(probe(path)["format"]["duration"])


def has_audio(path):
    return any(s["codec_type"] == "audio" for s in probe(path)["streams"])


def trim(i, o, a, b):
    run(FF + ["-ss", str(a), "-to", str(b), "-i", i] + ENC + [o])


def speed(i, o, f):
    f = float(f)
    atempo = []
    x = f
    while x > 2.0: atempo.append("atempo=2.0"); x /= 2.0
    while x < 0.5: atempo.append("atempo=0.5"); x /= 0.5
    atempo.append(f"atempo={x:.4f}")
    cmd = FF + ["-i", i, "-filter:v", f"setpts=PTS/{f}"]
    cmd += (["-filter:a", ",".join(atempo)] if has_audio(i) else [])
    run(cmd + ENC + [o])


def ramp(i, o):
    d = dur(i); a, b = d * 0.3, d * 0.7
    vf = (f"[0:v]trim=0:{a},setpts=PTS-STARTPTS[v1];[0:v]trim={a}:{b},setpts=(PTS-STARTPTS)/2.5[v2];"
          f"[0:v]trim={b},setpts=PTS-STARTPTS[v3];[v1][v2][v3]concat=n=3:v=1:a=0[v]")
    run(FF + ["-i", i, "-filter_complex", vf, "-map", "[v]", "-an"] + ENC[:8] + [o])


def scenes(i, th=0.3):
    err = run(["ffmpeg", "-hide_banner", "-i", i, "-vf", f"select='gt(scene,{th})',showinfo", "-f", "null", "-"], capture=True)
    ts = [float(m) for m in re.findall(r"pts_time:([\d.]+)", err)]
    print(json.dumps({"cuts": ts, "count": len(ts)}))
    return ts


def reorder(i, o, ranges):
    parts = [tuple(map(float, r.split("-"))) for r in ranges.split(",")]
    au = has_audio(i)
    fc = ""
    for k, (a, b) in enumerate(parts):
        fc += f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS[v{k}];"
        if au: fc += f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS[a{k}];"
    fc += "".join(f"[v{k}]" + (f"[a{k}]" if au else "") for k in range(len(parts)))
    fc += f"concat=n={len(parts)}:v=1:a={1 if au else 0}[v]" + ("[a]" if au else "")
    run(FF + ["-i", i, "-filter_complex", fc, "-map", "[v]"] + (["-map", "[a]"] if au else []) + ENC + [o])


def zoom(i, o, t, scale=1.15):
    t = float(t); s = float(scale)
    z = f"if(between(t,{t},{t+0.4}),1+({s}-1)*sin((t-{t})/0.4*PI/2),if(gt(t,{t+0.4}),{s},1))"
    w, h = [(s_["width"], s_["height"]) for s_ in probe(i)["streams"] if s_["codec_type"] == "video"][0]
    vf = f"crop=w='{w}/({z})':h='{h}/({z})':x='(in_w-out_w)/2':y='(in_h-out_h)/2',scale={w}:{h}"
    run(FF + ["-i", i, "-vf", vf] + ENC + [o])


def vertical(i, o):
    vf = ("[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30:2,eq=brightness=-0.12[bg];"
          "[b]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]")
    run(FF + ["-i", i, "-filter_complex", vf, "-map", "[v]"] + (["-map", "0:a"] if has_audio(i) else []) + ENC + [o])


def music(i, m, o, vol=0.35):
    if has_audio(i):  # duck the music under the existing track (sidechain)
        fc = (f"[1:a]volume={vol},aloop=-1:2e9[m];[0:a]asplit[s][k];[m][k]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=300[d];"
              f"[s][d]amix=inputs=2:duration=first:normalize=0[a]")
    else:
        fc = f"[1:a]volume={vol}[a]"
    run(FF + ["-i", i, "-stream_loop", "-1", "-i", m, "-filter_complex", fc, "-map", "0:v", "-map", "[a]", "-shortest"] + ENC + [o])


def srt(reel_json, out):
    p = json.load(open(reel_json)); fps = p.get("fps", 30); TR = 8
    t = 0.0; lines = []; n = 1
    for k, s in enumerate(p["scenes"]):
        d = s["seconds"]
        if s.get("caption"):
            def ts(x):
                h, r = divmod(x, 3600); m, r = divmod(r, 60)
                return f"{int(h):02}:{int(m):02}:{int(r):02},{int((r % 1) * 1000):03}"
            lines.append(f"{n}\n{ts(t + 0.1)} --> {ts(t + d - 0.05)}\n\u202b{s['caption']}\u202c\n"); n += 1
        cut = s.get("transition", "fade") == "cut" or k == len(p["scenes"]) - 1
        t += d - (0 if cut else TR / fps)
    open(out, "w", encoding="utf-8").write("\n".join(lines))
    print(f"{n - 1} captions → {out}")


def burn(i, s, o):
    style = "FontName=Heebo,FontSize=15,Bold=1,PrimaryColour=&H00DCE9EF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,MarginV=120,Alignment=2"
    run(FF + ["-i", i, "-vf", f"subtitles={s}:force_style='{style}'"] + ENC + [o])


def loud(i, o):
    run(FF + ["-i", i, "-af", "loudnorm=I=-14:TP=-1.0:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", o])


def versions(i, od):
    os.makedirs(od, exist_ok=True); d = dur(i)
    loud(i, f"{od}/v1-full.mp4")
    trim(i, f"{od}/v2-teaser-7s.mp4", 0, min(7, d))
    # loop cut: start mid-story, end on the opening frame so the reel replays seamlessly
    mid = round(d * 0.45, 2)
    reorder(i, f"{od}/v3-loop.mp4", f"{mid}-{d:.2f},0-{mid}")
    print(json.dumps({"versions": sorted(os.listdir(od))}))


def cover(i, o):
    d = dur(i); best = (None, -1)
    for k in range(1, 12):
        t = d * k / 12
        err = run(["ffmpeg", "-hide_banner", "-ss", str(t), "-i", i, "-frames:v", "1", "-vf", "signalstats,metadata=print", "-f", "null", "-"], capture=True)
        y = re.search(r"YAVG=([\d.]+)", err); hi = re.search(r"YHIGH=([\d.]+)", err); lo = re.search(r"YLOW=([\d.]+)", err)
        if y and hi and lo:
            score = (float(hi.group(1)) - float(lo.group(1))) - abs(float(y.group(1)) - 110) * 0.5  # contrast, mid exposure
            if score > best[1]: best = (t, score)
    run(FF + ["-ss", str(best[0]), "-i", i, "-frames:v", "1", "-q:v", "2", o])
    print(f"cover at {best[0]:.2f}s → {o}")


def sheet(i, o, n=8):
    n = int(n); d = dur(i); fps = n / d
    run(FF + ["-i", i, "-vf", f"fps={fps:.5f},scale=270:-1,tile={min(n,4)}x{(n+3)//4}", "-frames:v", "1", o])


def qa(i):
    info = probe(i); v = [s for s in info["streams"] if s["codec_type"] == "video"][0]
    a = [s for s in info["streams"] if s["codec_type"] == "audio"]
    err = run(["ffmpeg", "-hide_banner", "-i", i, "-af", "ebur128=peak=true", "-vf", "blackdetect=d=0.3:pix_th=0.08", "-f", "null", "-"], capture=True)
    I = re.findall(r"I:\s+(-?[\d.]+) LUFS", err); P = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", err)
    black = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", err)
    lufs = float(I[-1]) if I else None; peak = float(P[-1]) if P else None
    checks = {
        "vertical_1080x1920": (v["width"], v["height"]) == (1080, 1920),
        "fps_ok": eval(v["r_frame_rate"]) in (24, 25, 30, 60),
        "h264": v["codec_name"] == "h264",
        "has_audio": bool(a),
        "loudness_-16_to_-12": lufs is not None and -16.5 <= lufs <= -11.5,
        "true_peak_below_-0.5": peak is not None and peak <= -0.5,
        "no_black_gaps": not black,
        "length_under_90s": float(info["format"]["duration"]) <= 90,
    }
    rep = {"file": i, "duration": round(float(info["format"]["duration"]), 2), "lufs": lufs, "peak": peak, "black": black,
           "checks": checks, "passed": all(checks.values())}
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    return rep


if __name__ == "__main__":
    if len(sys.argv) < 3: sys.exit(__doc__)
    cmd, args = sys.argv[1], sys.argv[2:]
    fn = {"probe": lambda i: print(json.dumps(probe(i), indent=1)), "trim": trim, "speed": speed, "ramp": ramp, "scenes": scenes,
          "reorder": reorder, "zoom": zoom, "vertical": vertical, "music": music, "srt": srt, "burn": burn, "loud": loud,
          "versions": versions, "cover": cover, "sheet": sheet, "qa": qa}[cmd]
    fn(*args)
