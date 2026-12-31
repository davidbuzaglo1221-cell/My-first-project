#!/usr/bin/env python3
"""review.py - measure a FINISHED video and make the pictures a critic has to look at.

  python3 review.py OUT.mp4 [-o DIR] [--kind reel|wide] [--listen] [--max-static 1.5]

Prints a Hebrew pass/fail table, exits 1 when a hard check fails, and writes into DIR
(default: a "<name>-review" folder next to the video):
  hook.jpg     ten frames of the first three seconds
  sheet-N.jpg  one frame every half second
  phone.jpg    four moments at the size they have on a phone
  heard.txt    what is really said in the render (--listen, needs whisper-cli and the Hebrew model)
  report.json  the numbers
Standard library + ffmpeg only. It measures; it does not judge. The judging is in ../SKILL.md.
"""
import argparse, json, math, re, subprocess, sys
from pathlib import Path

MODEL = Path.home() / ".cache/whisper.cpp/ggml-ivrit-turbo-q5_0.bin"


def ff(*args):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", *map(str, args)], capture_output=True, text=True, errors="replace")
    return p.returncode, p.stderr


def probe(src):
    p = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(src)],
                       capture_output=True, text=True)
    if p.returncode:
        sys.exit(f"לא נפתח: {src}\n{p.stderr}")
    d = json.loads(p.stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"), None)
    if not v:
        sys.exit(f"אין תמונה בקובץ: {src}")
    a = next((s for s in d["streams"] if s["codec_type"] == "audio"), None)
    n, m = map(float, v["avg_frame_rate"].split("/"))
    return {"w": v["width"], "h": v["height"], "fps": round(n / m, 2) if m else 0, "dur": float(d["format"]["duration"]),
            "vdur": float(v.get("duration", 0)), "adur": float(a.get("duration", 0)) if a else None, "audio": bool(a)}


def pairs(log, start, end, dur):
    out, s = [], None
    for name, val in re.findall(rf"({start}|{end}):\s*(-?[\d.]+)", log):
        if name == start:
            s = max(0.0, float(val))
        elif s is not None:
            out.append((round(s, 2), round(float(val), 2)))
            s = None
    if s is not None:
        out.append((round(s, 2), round(dur, 2)))
    return out


def grid(src, out, times, cols, width):
    """Tile exact moments into one picture (left to right, top to bottom)."""
    tmp = out.parent / f".{out.stem}"
    tmp.mkdir(exist_ok=True)
    for i, t in enumerate(times):
        ff("-v", "error", "-y", "-ss", f"{t:.3f}", "-i", src, "-frames:v", 1, "-vf", f"scale={width}:-2", tmp / f"{i:03d}.png")
    rows = math.ceil(len(times) / cols)
    ff("-v", "error", "-y", "-i", tmp / "%03d.png", "-vf", f"tile={cols}x{rows}:padding=6:margin=6:color=gray", "-frames:v", 1, "-q:v", 3, out)
    for f in tmp.iterdir():
        f.unlink()
    tmp.rmdir()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src", type=Path)
    ap.add_argument("-o", "--out", type=Path)
    ap.add_argument("--kind", choices=["reel", "wide"], default="reel")
    ap.add_argument("--listen", action="store_true")
    ap.add_argument("--max-static", type=float, default=1.5)
    a = ap.parse_args()
    out = a.out or a.src.with_name(a.src.stem + "-review")
    out.mkdir(parents=True, exist_ok=True)
    m = probe(a.src)
    dur = m["dur"]
    rows = []  # (status, name, value, target)

    def add(ok, name, value, target, hard=True):
        rows.append(("עבר" if ok else ("נכשל" if hard else "לבדוק"), name, value, target))

    if a.kind == "reel":
        add((m["w"], m["h"]) == (1080, 1920), "מידות", f"{m['w']}×{m['h']}", "1080×1920")
        add(dur <= 60, "אורך", f"{dur:.1f} שנ׳", "עד 60", hard=False)
    add(m["fps"] >= 24, "פריימים בשנייה", m["fps"], "24 ומעלה")

    _, log = ff("-i", a.src, "-an", "-vf",
                f"scale=360:-2,blackdetect=d=0.08:pix_th=0.06:pic_th=0.99,freezedetect=n=-55dB:d={a.max_static},select='gt(scene,0.18)',showinfo",
                "-f", "null", "-")
    black = [(float(s), float(e)) for s, e in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", log)]
    freeze = pairs(log, "freeze_start", "freeze_end", dur)
    cuts = [round(float(t), 2) for t in re.findall(r"pts_time:([\d.]+)", log)]
    cuts = [c for i, c in enumerate(cuts) if i == 0 or c - cuts[i - 1] > 0.12]
    edges = [0.0, *cuts, dur]
    longest = max(b - s for s, b in zip(edges, edges[1:]))
    add(not any(s < 0.05 for s, _ in black), "הפריים הראשון", "שחור" if any(s < 0.05 for s, _ in black) else "יש תמונה", "לא שחור")
    mid = [b for b in black if b[0] >= 0.05 and b[1] < dur - 0.3]
    add(not mid, "מסך שחור באמצע", mid or "אין", "אין", hard=False)
    add(not freeze, f"תמונה קפואה מעל {a.max_static} שנ׳", freeze or "אין", "אין", hard=False)
    limit = 4 if a.kind == "reel" else 12
    add(longest <= limit, "הקטע הארוך בלי חיתוך", f"{longest:.1f} שנ׳ ({len(cuts)} חיתוכים)", f"עד {limit} שנ׳", hard=False)

    if not m["audio"]:
        add(False, "סאונד", "אין פס קול", "יש")
    else:
        _, log = ff("-i", a.src, "-vn", "-af", "silencedetect=noise=-38dB:d=0.7,ebur128=peak=true", "-f", "null", "-")
        lufs = float(re.findall(r"I:\s+(-?[\d.]+|-inf) LUFS", log)[-1])
        peak = float(re.findall(r"Peak:\s+(-?[\d.]+|-inf) dBFS", log)[-1])
        quiet = [q for q in pairs(log, "silence_start", "silence_end", dur) if q[1] < dur - 0.2 or q[1] - q[0] > 1.2]
        add(abs(lufs + 14) <= 1, "עוצמה", f"{lufs} LUFS", "‎-14 ±1")
        add(peak <= -0.9, "שיא העוצמה", f"{peak} dB", "‎-1 ומטה")
        add(not quiet, "שתיקה מעל 0.7 שנ׳", quiet or "אין", "רק בכוונה", hard=False)
        gap = abs(m["adur"] - m["vdur"]) if m["adur"] and m["vdur"] else 0
        add(gap <= 0.15, "הפרש תמונה-קול", f"{gap:.2f} שנ׳", "עד 0.15")

    hook = [min(3, dur) * i / 10 + 0.02 for i in range(10)]
    grid(a.src, out / "hook.jpg", hook, 5, 300)
    step = max(0.5, dur / 72)
    times = [i * step + 0.02 for i in range(int((dur - 0.05) / step) + 1)]
    sheets = []
    for k in range(0, len(times), 24):
        p = out / f"sheet-{k // 24 + 1}.jpg"
        grid(a.src, p, times[k:k + 24], 8 if a.kind == "reel" else 4, 230 if a.kind == "reel" else 420)
        sheets.append(p)
    grid(a.src, out / "phone.jpg", [dur * f for f in (0.02, 0.33, 0.62, 0.93)], 4, 390 if a.kind == "reel" else 780)

    if a.listen and m["audio"]:
        if MODEL.exists():
            ff("-v", "error", "-y", "-i", a.src, "-vn", "-ac", 1, "-ar", 16000, out / "a.wav")
            p = subprocess.run(["whisper-cli", "-m", str(MODEL), "-f", str(out / "a.wav"), "-l", "he", "-np"], capture_output=True, text=True)
            (out / "a.wav").unlink()
            (out / "heard.txt").write_text(p.stdout.strip() + "\n")
        else:
            add(False, "האזנה", "המודל העברי לא מותקן", "setup-video-tools.sh", hard=False)

    (out / "report.json").write_text(json.dumps({"file": str(a.src), **m, "cuts": cuts, "checks": rows}, ensure_ascii=False, indent=1))
    print(f"{a.src.name} · {dur:.1f} שנ׳\n")
    for r in rows:
        print(f"{r[0]:<6}| {r[1]}: {r[2]}  (יעד: {r[3]})")
    print("\nעכשיו להסתכל (חובה לפני שאומרים שהסרטון מוכן):")
    for p in [out / "hook.jpg", *sheets, out / "phone.jpg", *([out / "heard.txt"] if (out / "heard.txt").exists() else [])]:
        print(f"  {p}")
    print(f"\nתמונות בגיליון: אחת כל {step:.2f} שנ׳, משמאל לימין, 24 בגיליון")
    sys.exit(1 if any(r[0] == "נכשל" for r in rows) else 0)


if __name__ == "__main__":
    main()
