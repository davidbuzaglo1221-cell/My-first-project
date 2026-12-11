"""Vowel marks (niqqud) on what the voice reads, so Hila and Avri pick the right word.

Hebrew written without vowels is ambiguous ("ספר" can be sefer, safar or sapar), and the voice service guesses.
Every sentence is vocalized once, offline, by Phonikud (an open Hebrew vowel model, see nikud_lab.py) and stored in
nikud.json. Only what is sent to the voice changes: the text on screen and the word-by-word captions stay as they are,
because vowel marks never add or remove a space, so the voice's word timings still line up with the screen words.

Order of authority for each word: OVERRIDES (hand fixes for words the voices still misread) > masc (second person
read in the masculine, David is a man) > the model's vowels > the plain word.
"""
import json, os, re
from masc import masc

HERE = os.path.dirname(os.path.abspath(__file__))
TABLE_PATH = os.path.join(HERE, 'nikud.json')
# Standard niqqud only: sheva..qubuts, dagesh, shin/sin dots, qamats qatan. Phonikud's extra marks (stress, vocal
# sheva meteg, prefix bar) are for its own phonemizer and are dropped.
KEEP = {chr(c) for c in range(0x05B0, 0x05BD)} | {'ׁ', 'ׂ', 'ׇ'}
MARK = re.compile('[֑-ׇ]')
# Hand fixes: plain word -> vocalized word. Applied after everything else (with the usual one-letter prefixes).
OVERRIDES: dict[str, str] = {}

_table = None


def table():
    global _table
    if _table is None:
        _table = json.load(open(TABLE_PATH, encoding='utf-8')) if os.path.exists(TABLE_PATH) else {}
    return _table


def standard(vocalized: str) -> str:
    """Keep only standard vowel marks from a model's output."""
    return ''.join(c for c in vocalized.replace('|', '') if not MARK.match(c) or c in KEEP)


MALE = re.compile('([א-ת])([ְ-ׇ]*?)([ֹֻ])([ְ-ׇ]*)ו(?![ְ-ׇ])')
DAGESH = re.compile('([א-ת])([ְ-ׇ]*)')


def spoken(v: str) -> str:
    """The voice reads marks literally (measured by the pronunciation scan, pron_scan.py): a qamats qatan (כׇּל) comes
    out as "kal" and a doubling dagesh (אַתָּה) is held twice as long. Spoken modern Hebrew has neither, so qamats qatan
    becomes holam, a dagesh stays only on ב כ פ and the vav of shuruk, and holam/qubuts written before a vav go on it."""
    v = v.replace('ׇ', 'ֹ')
    v = MALE.sub(lambda m: m[1] + m[2] + m[4] + 'ו' + ('ֹ' if m[3] == 'ֹ' else 'ּ'), v)
    return DAGESH.sub(lambda m: m.group(1) + (m.group(2) if m.group(1) in 'בכךפףו' else m.group(2).replace('ּ', '')), v)


def plain(t: str) -> str:
    return MARK.sub('', t)


def merge(text: str, vocalized: str) -> str:
    """Word by word: the model's vowels, except where masc or an override decides. Falls back to masc(text) when the
    model's output does not line up word for word with the original."""
    a, b = text.split(' '), spoken(standard(vocalized)).split(' ')
    if len(a) != len(b) or any(plain(x) != y for x, y in zip(b, a)):
        return masc(text)
    out = []
    for w, v in zip(a, b):
        m = masc(w)
        out.append(m if m != w else v)
    return ' '.join(out)


def voice_text(text: str) -> str:
    """What the voice should read for one sentence of the script."""
    v = table().get(text)
    t = merge(text, v) if v else masc(text)
    if OVERRIDES:
        t = re.sub(r'[א-תְ-ׇ]+', lambda m: OVERRIDES.get(plain(m.group(0)), m.group(0)), t)
    return t
