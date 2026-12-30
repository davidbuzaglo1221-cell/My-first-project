#!/usr/bin/env python3
"""Check text before David sees it: dashes, mixed brands, subtitles over three words, repeats, overlaps.
check_copy.py [--srt subs.srt] [--text caption.txt ...]   Exit 1 when something is wrong."""
import argparse, re, sys

def text_problems(name, s):
    out = []
    if re.search("[\u2012-\u2015\u2212]|--", s):
        out.append(f"{name}: long dash or double hyphen")
    if re.search(r"maison\s+de\s+buzaglo", s, re.I) and re.search(r"men['\u2019]?s\s+grooming", s, re.I):
        out.append(f"{name}: both brands in one text, ask David")
    return out

def seconds(t):
    h, m, s = t.replace(",", ".").split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)

def srt_problems(name, s):
    out, last_text, last_end, count = [], None, 0.0, 0
    for block in re.split(r"\n\s*\n", s.replace("\r", "").strip()):
        lines = block.split("\n")
        i = next((n for n, l in enumerate(lines) if "-->" in l), None)
        if i is None:
            out.append(f"{name}: block without times: {block[:30]!r}"); continue
        count += 1
        a, b = [seconds(x.split()[0]) for x in lines[i].split("-->")]
        words = " ".join(lines[i + 1:]).split()
        text = " ".join(words)
        if not words: out.append(f"{name} cue {count}: empty")
        if len(words) > 3: out.append(f"{name} cue {count}: {len(words)} words: {text}")
        if b <= a: out.append(f"{name} cue {count}: ends before it starts")
        if a < last_end - 0.001: out.append(f"{name} cue {count}: overlaps the one before")
        if text and text == last_text: out.append(f"{name} cue {count}: repeated: {text}")
        out += text_problems(f"{name} cue {count}", text)
        last_text, last_end = text, b
    if not count: out.append(f"{name}: no cues")
    return out

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--srt", nargs="*", default=[]); p.add_argument("--text", nargs="*", default=[])
    a = p.parse_args()
    if not a.srt and not a.text: p.error("give --srt or --text")
    bad = []
    for f in a.srt: bad += srt_problems(f, open(f, encoding="utf-8-sig").read())
    for f in a.text: bad += text_problems(f, open(f, encoding="utf-8-sig").read())
    print("\n".join(bad) if bad else "ok")
    sys.exit(bool(bad))

if __name__ == "__main__":
    main()
