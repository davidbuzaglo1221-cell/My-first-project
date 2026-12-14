"""Vowel marks (niqqud) on what the voice reads, so Hila and Avri pick the right word.

Hebrew written without vowels is ambiguous ("ספר" can be sefer, safar or sapar), and the voice service guesses.
Every sentence is vocalized once, offline, by Phonikud (an open Hebrew vowel model, see nikud_lab.py) and stored in
nikud.json. Only what is sent to the voice changes: the text on screen and the word-by-word captions stay as they are,
because vowel marks never add or remove a space, so the voice's word timings still line up with the screen words.

Measured 11.12.2026 (nikud_lab.py ab, two chapters, both voices, ivrit-ai Whisper): full niqqud on every word fixed a
few ambiguous words (ממטרות, עצה כספית, על לוטו) and broke about as many (כיוון, חווה: Phonikud writes double vav its
own way; it also mis-vocalizes words like הרגלים, ריבית דריבית). Net word error was flat: Hila 4.45% -> 4.59%, Avri
4.74% -> 4.88% (sentences that recorded in both variants; a few recordings failed on the runner). So the default
is targeted niqqud: vowels only on the words that need them (FIXES / OVERRIDES, filled from the pronunciation scan),
and the model's full vowels only with NIKUD=full.

Order of authority for each word: FIXES (this word in this sentence) > OVERRIDES (this word everywhere) > masc
(second person read in the masculine, David is a man) > the model's vowels (full mode only) > the plain word.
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
OVERRIDES: dict[str, str] = {
    # Authors' names the voices read wrong (pronunciation scan, 11.12.2026): Voss, Gallo, Newport, Cabane, Covey, Tolle.
    'ווס': 'ווֹס', 'גאלו': 'גָאלוֹ', 'ניופורט': 'נְיוּפּוֹרְט', 'קבן': 'קַבָּן', 'קובי': 'קוֹבִי', 'טולה': 'טוֹלֶה',
}
# Hand fixes in context: nikud_fixes.json = [{"sent": <sentence as in the script>, "word": <index>, "form": <vocalized>}]
FIXES_PATH = os.path.join(HERE, 'nikud_fixes.json')
MODE = os.environ.get('NIKUD', 'words')  # words (default) | full | 0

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


def voice_text(text: str, voice=None) -> str:
    """What the voice should read for one sentence of the script. A reading the sweep heard better for this voice wins."""
    if voice and text in best().get(voice, {}):
        return best()[voice][text]
    if MODE == '0':
        return masc(text)
    v = table().get(text) if MODE == 'full' else None
    words = (merge(text, v) if v else masc(text)).split(' ')
    if OVERRIDES:
        words = [_override(w) for w in words]
    src = text.split(' ')
    for i, form in fixes().get(text, {}).items():
        if i < len(words) and plain(form) == LETTERS.sub('', src[i]):
            lead, tail = re.match('^[^א-ת]*', src[i]).group(0), re.search('[^א-ת]*$', src[i]).group(0)
            words[i] = lead + form + tail
    # hebrew-nikud-voice: the voice ignores the Hebrew geresh (reads ג׳ as a hard G); an ASCII apostrophe is read as j/zh/ch
    return ' '.join(words).replace('\u05F3', "'")


_fixes = None
_best = None
# sweep.py: per voice, the reading of a sentence that Hebrew Whisper heard best ({voice: {sentence: voice text}}).
BEST_PATH = os.path.join(HERE, 'nikud_best.json')


def best():
    global _best
    if _best is None:
        _best = json.load(open(BEST_PATH, encoding='utf-8')) if os.path.exists(BEST_PATH) and MODE != '0' else {}
    return _best


LETTERS = re.compile('[^א-ת]')


def fixes():
    global _fixes
    if _fixes is None:
        _fixes = {}
        if os.path.exists(FIXES_PATH):
            for f in json.load(open(FIXES_PATH, encoding='utf-8')):
                _fixes.setdefault(f['sent'], {})[int(f['word'])] = f['form']
    return _fixes


def _override(w: str) -> str:
    """A word everywhere, after an optional prefix of ו ש ב ל כ מ ה, which keeps the form it has."""
    core = plain(LETTERS.sub('', w))
    for i in range(0, min(3, len(core) - 1)):
        if core[i:] in OVERRIDES and all(c in 'ושבלכמה' for c in core[:i]):
            lead, tail = re.match('^[^א-ת]*', w).group(0), re.search('[^א-ת]*$', w).group(0)
            return lead + core[:i] + OVERRIDES[core[i:]] + tail
    return w
