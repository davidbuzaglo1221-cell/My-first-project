#!/usr/bin/env python3
"""Fish Audio narration for the studio — official Python SDK (fish-audio-sdk), official REST API.

The API key is NOT in this repo. In the cloud container it is a network secret on the
environment, injected by the proxy into the Authorization header of requests to
api.fish.audio; the SDK only needs a placeholder in FISH_API_KEY. On a Mac, put the real
key in the macOS Keychain / a local env var — never in a file that is committed.

Free by default: model `s3-pro-free` (same model as s3-pro, $0, fair-use limits; no
latency="low"). Paid models (s3-pro, drama-3) only with --paid, after David approves.

  fish_voice.py say   "<text or @file.txt>" -o out.wav [--voice ID] [--clone ref.wav --clone-text "..."]
                       [--speed 1.0] [--volume 0] [--lang en] [--format wav|mp3|opus] [--rate 44100]
                       [--style podcast|ad|calm|energetic] [--srt out.srt]
  fish_voice.py voices [--lang en] [--query podcast]          search the public voice library (free)
  fish_voice.py clone  ref.wav --name "David" [--text "transcript"]   persistent private voice (free to create)
  fish_voice.py whoami                                         key type, scopes, spend limit (free)

Emotion / delivery: write directions in square brackets inside the text, e.g.
"[warm, confident] Welcome back. [short pause] Today we ..." (s3-pro / s3-pro-free).
Pronunciation: phoneme markers <|phoneme_start|>...<|phoneme_end|> (English uses CMU Arpabet),
or a pronunciation dictionary made in the Fish Audio web app.
"""
import argparse, json, os, re, sys
from pathlib import Path

os.environ.setdefault("FISH_API_KEY", "proxy-injected")  # the proxy replaces the header value

from fishaudio import FishAudio  # noqa: E402
from fishaudio.types import ReferenceAudio, TTSConfig  # noqa: E402

FREE_MODEL = "s3-pro-free"

# Delivery presets: a leading direction + speed. Directions are plain language (S3 Pro).
STYLES = {
    "podcast": ("[warm, relaxed, conversational podcast host, natural pauses]", 1.0),
    "ad": ("[confident, punchy, premium commercial voice-over]", 1.08),
    "calm": ("[calm, low, intimate narration]", 0.92),
    "energetic": ("[energetic, upbeat, smiling presenter]", 1.12),
}


def client():
    return FishAudio()


def read_text(t):
    return Path(t[1:]).read_text(encoding="utf-8") if t.startswith("@") else t


def fmt_ts(ms, sep):
    h, ms = divmod(int(ms), 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def group_cues(segments, max_chars=42, max_ms=6000, max_gap=600):
    cues = []
    for seg in segments:
        w = seg.text.strip()
        if not w:
            continue
        st, en = round(seg.start * 1000), round(seg.end * 1000)
        if cues:
            c = cues[-1]
            t = f"{c['text']} {w}"
            if st - c["end"] <= max_gap and len(t) <= max_chars and en - c["start"] <= max_ms:
                c["text"], c["end"] = t, max(c["end"], en)
                continue
        cues.append({"start": st, "end": en, "text": w})
    for i, c in enumerate(cues):
        if c["end"] <= c["start"]:
            nxt = cues[i + 1]["start"] if i + 1 < len(cues) else c["start"] + 500
            c["end"] = max(min(c["start"] + 500, nxt), c["start"] + 1)
    return cues


def write_captions(cues, srt_path):
    srt_path = Path(srt_path)
    with open(srt_path, "w", encoding="utf-8") as f:
        for i, c in enumerate(cues, 1):
            f.write(f"{i}\n{fmt_ts(c['start'], ',')} --> {fmt_ts(c['end'], ',')}\n{c['text']}\n\n")
    with open(srt_path.with_suffix(".vtt"), "w", encoding="utf-8") as f:
        f.write("WEBVTT\n\n")
        for c in cues:
            f.write(f"{fmt_ts(c['start'], '.')} --> {fmt_ts(c['end'], '.')}\n{c['text']}\n\n")
    srt_path.with_suffix(".cues.json").write_text(json.dumps(cues, ensure_ascii=False, indent=1))


def cmd_say(a):
    text = read_text(a.text)
    speed = a.speed
    if a.style:
        direction, style_speed = STYLES[a.style]
        text = f"{direction} {text}"
        speed = speed or style_speed
    speed = speed or 1.0
    model = a.model if a.paid else FREE_MODEL
    if a.model != FREE_MODEL and not a.paid:
        print(f"[fish] {a.model} is paid: using {FREE_MODEL}. Add --paid only after David approves.")
    cfg = dict(format=a.format, normalize=True, latency="normal")
    if a.format in ("wav", "pcm"):
        cfg["sample_rate"] = a.rate
    if a.format == "mp3":
        cfg["mp3_bitrate"] = 192
    kw = dict(text=text, model=model, speed=speed, config=TTSConfig(**cfg))
    if a.volume:
        kw["volume"] = a.volume
    if a.voice:
        kw["reference_id"] = a.voice
    if a.clone:  # instant, per-request clone from David's sample (nothing stored as a model)
        kw["references"] = [ReferenceAudio(audio=Path(a.clone).read_bytes(), text=a.clone_text or "")]
    if a.lang:
        kw["language"] = a.lang
    c = client()
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        if a.srt:
            r = c.tts.convert_with_timestamps(**kw)
            out.write_bytes(r.audio)
            if r.segments:
                write_captions(group_cues(r.segments), a.srt)
        else:
            out.write_bytes(c.tts.convert(**kw))
    except TypeError as e:  # older/newer SDK without a keyword: retry without it
        bad = re.search(r"'(\w+)'", str(e))
        if not bad or bad.group(1) not in kw:
            raise
        kw.pop(bad.group(1))
        print(f"[fish] SDK has no '{bad.group(1)}' option; generated without it")
        out.write_bytes(c.tts.convert(**kw))
    meta = {"model": model, "speed": speed, "voice": a.voice, "cloned_from": a.clone, "style": a.style,
            "format": a.format, "text": text}
    out.with_suffix(".json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f"[fish] {out} ({out.stat().st_size // 1024} KB, model {model})")


def cmd_voices(a):
    c = client()
    res = c.voices.list(page_size=a.n, title=a.query, language=a.lang, sort_by="score")
    for v in getattr(res, "items", res):
        print(f"{v.id}  {v.title[:40]:40}  {','.join(getattr(v, 'languages', []) or [])}")


def cmd_clone(a):
    c = client()
    v = c.voices.create(title=a.name, voices=[Path(a.ref).read_bytes()],
                        texts=[a.text] if a.text else None, visibility="private",
                        description="Studio voice clone (private)")
    print(f"[fish] voice id: {v.id}  (use --voice {v.id})")


def cmd_whoami(a):
    import httpx
    r = httpx.get("https://api.fish.audio/apikey/self",
                  headers={"Authorization": f"Bearer {os.environ['FISH_API_KEY']}"}, timeout=30)
    print(r.status_code, r.text[:600])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("say"); s.add_argument("text"); s.add_argument("-o", "--out", required=True)
    s.add_argument("--voice"); s.add_argument("--clone"); s.add_argument("--clone-text")
    s.add_argument("--speed", type=float); s.add_argument("--volume", type=float, default=0)
    s.add_argument("--lang"); s.add_argument("--format", default="wav", choices=["wav", "mp3", "opus", "pcm"])
    s.add_argument("--rate", type=int, default=44100); s.add_argument("--style", choices=list(STYLES))
    s.add_argument("--srt"); s.add_argument("--model", default=FREE_MODEL); s.add_argument("--paid", action="store_true")
    s.set_defaults(f=cmd_say)
    s = sp.add_parser("voices"); s.add_argument("--lang"); s.add_argument("--query"); s.add_argument("-n", type=int, default=10)
    s.set_defaults(f=cmd_voices)
    s = sp.add_parser("clone"); s.add_argument("ref"); s.add_argument("--name", required=True); s.add_argument("--text")
    s.set_defaults(f=cmd_clone)
    s = sp.add_parser("whoami"); s.set_defaults(f=cmd_whoami)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
