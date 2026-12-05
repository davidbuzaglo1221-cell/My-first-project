#!/usr/bin/env python3
"""Sync narration, images, clips, music and captions into one vertical film.

  assemble.py <project>   (reads studio/projects/<project>/shots.json)

shots.json keys used here:
  "voiceover": {"text": "...", "style": "podcast", "lang": "en", "voice": "<optional id>"}
  "music": "audio/music.mp3"            licensed track (credit it); ducked under the voice
  "captions": true                       burn word-timed captions (English/Latin; Hebrew goes through Remotion)
  "shots": [{"id": "s01", "weight": 1}]  order of shots; weight = share of the voice-over length
  "music_start": 12.0                    where in the track the film starts (seconds)
  "beats": [..]                          beat times of the track (seconds); with no voice-over, cuts snap to them
  shot "sfx": [{"file": "sfx/rain.wav", "at": 0.0, "from": 0.0, "dur": 3, "gain": 0.6}]
                                         real recorded sounds placed relative to the shot start

Rules: each shot is a Wan clip from enhanced/ (or clips/) if it exists, otherwise its keyframe image with a
slow push-in (Ken Burns). Cut points snap to the nearest word boundary from the Fish Audio timings, so a
cut never lands mid-word. Clips shorter than their slot are slowed (down to 0.6x) and then held on the
last frame; longer clips are trimmed. Audio: voice at -14 LUFS, music side-chain ducked under it.
"""
import json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PY_HF = "/home/user/comfy-env/hfvenv/bin/python"
W, H, FPS = 1080, 1920, 30


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"command failed: {' '.join(map(str, cmd[:6]))}…\n{r.stderr[-900:]}")
    return r.stdout


def duration(p):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]).strip())


def ensure_voice(p, spec):
    vo = spec.get("voiceover")
    if not vo:
        return None, []
    wav, srt = p / "audio" / "vo.wav", p / "audio" / "vo.srt"
    if not wav.exists():
        cmd = [PY_HF, "-I", str(ROOT / "voice" / "fish_voice.py"), "say", vo["text"], "-o", str(wav), "--srt", str(srt),
               "--style", vo.get("style", "podcast")]
        if vo.get("lang"):
            cmd += ["--lang", vo["lang"]]
        if vo.get("voice"):
            cmd += ["--voice", vo["voice"]]
        print(run(cmd).strip())
    cues_f = srt.with_suffix(".cues.json")
    cues = json.loads(cues_f.read_text()) if cues_f.exists() else []
    return wav, cues


def plan_cuts(total, shots, cues, beats=()):
    weights = [s.get("weight", 1) for s in shots]
    acc, bounds = 0.0, [0.0]
    for w in weights[:-1]:
        acc += total * w / sum(weights)
        bounds.append(acc)
    bounds.append(total)
    edges = sorted({c["start"] / 1000 for c in cues} | {c["end"] / 1000 for c in cues}) or sorted(beats)
    if edges:  # snap inner cuts to the closest word/phrase boundary
        for i in range(1, len(bounds) - 1):
            bounds[i] = min(edges, key=lambda e: abs(e - bounds[i]))
    return [(bounds[i], bounds[i + 1]) for i in range(len(shots)) if bounds[i + 1] - bounds[i] > 0.3]


LOOKS = {  # same grades as studio.py enhance, so stills and clips match
    "sepia": "eq=contrast=1.06:saturation=0.55:gamma=0.98,colorbalance=rs=.06:gs=.02:bs=-.06:rm=.05:bm=-.05,curves=all='0/0.03 0.5/0.5 1/0.97'",
    "cinema": "eq=contrast=1.08:saturation=0.92,colorbalance=rs=-.04:bs=.05:rh=.05:bh=-.04,curves=all='0/0.02 0.25/0.22 0.75/0.78 1/0.98'",
    "clean": "eq=contrast=1.03:saturation=1.02",
}
MOVES = {  # camera move for a still keyframe (zoom expr, x expr, y expr); f = frames
    "in": ("1+0.08*on/{f}", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
    "out": ("1.08-0.08*on/{f}", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
    "up": ("1.08", "iw/2-(iw/zoom/2)", "(ih-ih/zoom)*(1-on/{f})"),
    "down": ("1.08", "iw/2-(iw/zoom/2)", "(ih-ih/zoom)*on/{f}"),
    "left": ("1.08", "(iw-iw/zoom)*(1-on/{f})", "ih/2-(ih/zoom/2)"),
}


def render_shot(p, shot, seconds, out, look=None):
    clip = next((c for c in [p / "enhanced" / f"{shot['id']}.mp4", p / "clips" / f"{shot['id']}.mp4"] if c.exists()), None)
    base = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},format=yuv420p"
    if clip:
        d = duration(clip)
        slow = min(max(seconds / d, 1.0), 1 / 0.6)  # stretch up to 0.6x speed
        vf = f"setpts={slow:.4f}*PTS,{base},tpad=stop_mode=clone:stop_duration={seconds:.3f}"
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clip), "-vf", vf, "-t", f"{seconds:.3f}", "-an", "-c:v", "libx264",
             "-crf", "16", "-preset", "medium", str(out)])
    else:
        img = p / "images" / f"{shot['id']}.png"
        frames = int(round(seconds * FPS))
        z, x, y = (e.format(f=frames) for e in MOVES[shot.get("move", "in")])
        fr = shot.get("_frame")
        if fr:  # punch-in framing: base zoom fr.z centred on (cx, cy), slow push on top
            z = f"{fr['z']}*(1+0.04*on/{frames})"
            x = f"max(0,min(iw-iw/zoom,iw*{fr['cx']}-iw/zoom/2))"
            y = f"max(0,min(ih-ih/zoom,ih*{fr['cy']}-ih/zoom/2))"
        grade = f"{LOOKS[look]},noise=alls=5:allf=t," if look else ""
        vf = (f"scale={W * 2}:{H * 2}:force_original_aspect_ratio=increase,crop={W * 2}:{H * 2},"
              f"zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s={W}x{H}:fps={FPS},{grade}format=yuv420p")
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(img), "-vf", vf, "-frames:v", str(frames), "-c:v", "libx264",
             "-crf", "16", "-preset", "medium", str(out)])


def main(project):
    p = ROOT / "projects" / project
    spec = json.loads((p / "shots.json").read_text())
    wav, cues = ensure_voice(p, spec)
    total = duration(wav) + 0.6 if wav else sum(s.get("seconds", 3) for s in spec["shots"])
    m0 = float(spec.get("music_start", 0))
    beats = [b - m0 for b in spec.get("beats", []) if 0 < b - m0 < total]
    cuts = plan_cuts(total, spec["shots"], cues, beats)
    tmp = p / "final" / "_parts"
    tmp.mkdir(parents=True, exist_ok=True)
    parts = []
    for shot, (a, b) in zip(spec["shots"], cuts):
        has_clip = any((p / d / f"{shot['id']}.mp4").exists() for d in ("enhanced", "clips"))
        frs = None if has_clip else shot.get("frames")  # a moving clip plays through; framings are for stills
        if not frs:  # one continuous shot
            segs = [(a, b, None)]
        else:  # edit inside the shot: cut between framings of the same image on the beat
            want = [a + (b - a) * k / len(frs) for k in range(1, len(frs))]
            inner = [min((t for t in beats if a + 0.4 < t < b - 0.4), key=lambda t: abs(t - w), default=w) for w in want]
            ed = [a] + sorted(set(inner)) + [b]
            segs = [(ed[k], ed[k + 1], frs[k]) for k in range(len(ed) - 1)]
        for k, (sa, sb, fr) in enumerate(segs):
            out = tmp / f"{shot['id']}_{k}.mp4"
            render_shot(p, dict(shot, _frame=fr), sb - sa, out, spec.get("look"))
            parts.append(out)
            print(f"[assemble] {shot['id']}.{k}: {sa:.2f}–{sb:.2f}s")
    lst = tmp / "list.txt"
    lst.write_text("".join(f"file '{x}'\n" for x in parts))
    picture = tmp / "picture.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(picture)])

    inputs, filters, amap = ["-i", str(picture)], [], None
    if wav:
        inputs += ["-i", str(wav)]
        filters.append("[1:a]aresample=48000,apad=pad_dur=0.6,loudnorm=I=-14:TP=-1.5:LRA=9[vo]")
        amap = "[vo]"
    music = spec.get("music")
    if music:
        inputs += ["-ss", f"{m0:.3f}", "-stream_loop", "-1", "-i", str(p / music)]
        mi = len([x for x in inputs if x == "-i"]) - 1
        mv = 0.35 if wav else float(spec.get("music_gain", 0.8))
        filters.append(f"[{mi}:a]aresample=48000,volume={mv},afade=t=in:d=0.15,"
                       f"afade=t=out:st={max(total - 1.2, 0):.3f}:d=1.2[mu]")
        if wav:
            filters.append("[vo]asplit=2[vo1][vo2];[mu][vo2]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck];"
                           "[vo1][duck]amix=inputs=2:duration=first:normalize=0[mix]")
            amap = "[mix]"
        else:
            amap = "[mu]"
    sfx = []  # real recorded sounds, placed per shot
    for shot, (a, b) in zip(spec["shots"], cuts):
        for fx in shot.get("sfx", []):
            n = len([x for x in inputs if x == "-i"])
            inputs += ["-i", str(p / fx["file"])]
            d = float(fx.get("dur", b - a))
            at = a + float(fx.get("at", 0))
            filters.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start={fx.get('from', 0)}:duration={d:.3f},"
                           f"asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st={max(d - 0.3, 0):.3f}:d=0.3,"
                           f"volume={fx.get('gain', 0.6)},adelay={int(at * 1000)}:all=1[fx{len(sfx)}]")
            sfx.append(f"[fx{len(sfx)}]")
    if sfx:
        base = amap or None
        ins = ([base] if base else []) + sfx
        filters.append("".join(ins) + f"amix=inputs={len(ins)}:duration=longest:normalize=0,"
                       "loudnorm=I=-14:TP=-1.5:LRA=11[fxmix]")
        amap = "[fxmix]"
    vf = "null"
    if spec.get("captions") and wav and (p / "audio" / "vo.srt").exists():
        style = ("FontName=Inter Display,Bold=1,FontSize=13,PrimaryColour=&H00F0F4F5,OutlineColour=&H80000000,"
                 "BorderStyle=1,Outline=1.2,Shadow=0,Alignment=2,MarginV=62")
        vf = f"subtitles={p / 'audio' / 'vo.srt'}:force_style='{style}'"
    et = spec.get("end_title")
    if et:  # short serif title over the last seconds (Hebrew RTL is handled by libass + fribidi)
        ass = p / "final" / "_parts" / "end_title.ass"
        st = max(total - float(et.get("seconds", 2.2)), 0)
        t0, t1 = f"0:00:{st:05.2f}", f"0:00:{total:05.2f}"
        font = et.get("font", "David Libre")
        lines = et["lines"]
        ev = [f"Dialogue: 0,{t0},{t1},Title,,0,0,0,,{{\\fad(500,0)}}{lines[0]}"]
        if len(lines) > 1:
            ev.append(f"Dialogue: 0,{t0},{t1},Sub,,0,0,0,,{{\\fad(900,0)}}{lines[1]}")
        ass.write_text(f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Title,{font},{et.get('size', 96)},&H00DCE9EF,&H00DCE9EF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,0,3,2,60,60,{et.get('margin', 300)},1
Style: Sub,{font},{int(et.get("size", 96) * 0.5)},&H005CA1C9,&H005CA1C9,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,0,2,2,60,60,{et.get('margin', 300) - 90},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n", encoding="utf-8")
        vf = (vf + "," if vf != "null" else "") + f"subtitles={ass}:fontsdir={ROOT / 'fonts'}"
    filters.append(f"[0:v]{vf}[v]")
    dst = p / "final" / f"{project}.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(filters), "-map", "[v]"]
    if amap:
        cmd += ["-map", amap, "-c:a", "aac", "-b:a", "256k"]
    cmd += ["-c:v", "libx264", "-crf", "17", "-preset", "slow", "-pix_fmt", "yuv420p", "-t", f"{total:.3f}",
            "-movflags", "+faststart", str(dst)]
    run(cmd)
    print(f"[assemble] final -> {dst} ({total:.1f}s)")


if __name__ == "__main__":
    main(sys.argv[1])
