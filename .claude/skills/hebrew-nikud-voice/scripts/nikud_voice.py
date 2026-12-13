"""Hebrew niqqud voice: the voice reads a fully vocalized text, the captions stay plain.

    nikud_voice.py check plan.json        # a studio plan: scenes[].narration + scenes[].say
    nikud_voice.py check lines.txt        # one line per sentence: "plain ||| vocalized"
    nikud_voice.py voice "<plain>" "<vocalized>"   # prints what the voice should get

In code:  from nikud_voice import voice_text;  tts(voice_text(narration, say))
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

MARKS = re.compile('[֑-ׇ]')          # cantillation + niqqud
VOWELS = re.compile('[ְ-ׇֻ]')     # sheva .. qubuts, qamats qatan (not dagesh/shin dots)
LETTER = re.compile('[א-ת]')
HEB_WORD = re.compile('[א-ת][א-ת֑-ׇ׳\'"]*')
GERESH = '׳'
DAGESH = 'ּ'
# letters whose dagesh is heard in spoken Hebrew (b k p) + vav as shuruk
DAGESH_OK = set('בכךפףו')
LOAN_GERESH = {'פיגמה': 'פיג׳מה', 'גינס': 'ג׳ינס', 'צק': 'צ׳ק', 'ציפס': 'צ׳יפס', 'זקט': 'ז׳קט', 'גוב': 'ג׳וב', 'גאז': 'ג׳אז'}


def plain(t: str) -> str:
    return MARKS.sub('', t).replace("'", GERESH)


def words(t: str) -> list[str]:
    return t.split()


def spoken(v: str) -> str:
    """Normalize hand niqqud to what the voice should get: ASCII apostrophe for geresh, no doubling dagesh
    except on b/k/p and shuruk, qamats qatan as holam."""
    v = v.replace(GERESH, "'").replace('ׇ', 'ֹ')
    out = []
    prev = ''
    for c in v:
        if c == DAGESH and prev and prev not in DAGESH_OK:
            continue
        out.append(c)
        if LETTER.match(c):
            prev = c
    return ''.join(out)


def problems(narration: str, say: str | None) -> list[str]:
    errs = []
    if not say or not say.strip():
        return ['missing vocalized "say" text']
    if words(plain(say)) != words(narration.replace("'", GERESH)):
        errs.append(f'letters differ from the caption text: {plain(say)!r} vs {narration!r}')
    for w in HEB_WORD.findall(say):
        letters = LETTER.findall(w)
        if len(letters) > 1 and not VOWELS.search(w) and 'ו\u05BC' not in w:  # shuruk (וּ) is a vowel too
            errs.append(f'no niqqud on "{w}"')
    if GERESH in say:
        errs.append('Hebrew geresh ׳ in say (the voice ignores it): write an ASCII apostrophe after the vowel')
    for w in words(narration):
        core = re.sub('[^א-ת]', '', w)
        for i in range(0, 3):
            if core[i:] in LOAN_GERESH and GERESH not in w and "'" not in w:
                errs.append(f'"{w}" looks like a loanword needing geresh ({LOAN_GERESH[core[i:]]})')
                break
    return errs


def warnings(say: str) -> list[str]:
    out = []
    prev = ''
    for c in say:
        if c == DAGESH and prev and prev not in DAGESH_OK:
            out.append(f'doubling dagesh on {prev} (removed for the voice)')
        if LETTER.match(c):
            prev = c
    return out


def voice_text(narration: str, say: str | None) -> str:
    """The text the TTS gets. Raises ValueError if the line is not ready."""
    errs = problems(narration, say)
    if errs:
        raise ValueError('; '.join(errs))
    return spoken(say)


def load(path: Path) -> list[tuple[str, str | None]]:
    if path.suffix == '.json':
        plan = json.loads(path.read_text(encoding='utf-8'))
        return [(s.get('narration', ''), s.get('say')) for s in plan.get('scenes', [])]
    rows = []
    for line in path.read_text(encoding='utf-8').splitlines():
        if line.strip():
            a, _, b = line.partition('|||')
            rows.append((a.strip(), b.strip() or None))
    return rows


def main(argv: list[str]) -> int:
    if len(argv) >= 3 and argv[1] == 'voice':
        print(voice_text(argv[2], argv[3] if len(argv) > 3 else None))
        return 0
    if len(argv) != 3 or argv[1] != 'check':
        print(__doc__)
        return 2
    bad = 0
    for i, (n, s) in enumerate(load(Path(argv[2])), 1):
        errs = problems(n, s)
        for w in warnings(s or ''):
            print(f'  line {i}: note: {w}')
        if errs:
            bad += 1
            print(f'✗ line {i}: ' + ' | '.join(errs))
        else:
            print(f'✓ line {i}: {spoken(s)}')
    print('ready' if not bad else f'{bad} line(s) to fix')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
