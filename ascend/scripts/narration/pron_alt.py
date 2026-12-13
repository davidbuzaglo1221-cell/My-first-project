"""Five fixed words still sounded like the old misreading after the Dec 11 re-record (זהה, קבע, אמור, ושאל, הרגש).
For every sentence they occur in, record the sentence plain (twice, for the noise floor), with the old misreading marked,
and with each candidate marking; compare the word's audio with the plain recording and with the misreading.
A marking that the voice honours lands far from both. Writes $OUT/alt.jsonl and the recordings to $OUT/mp3/."""
import asyncio, hashlib, json, os, re
from pron_scan_lib import NAMES, record, pcm, distance
from masc import masc

OUT = os.environ.get('OUT', 'alt-out'); os.makedirs(f'{OUT}/mp3', exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
WRONG = {'אמור': 'אָמוּר', 'ושאל': 'וְשָׁאַל', 'הרגש': 'הָרֶגֶשׁ', 'זהה': 'זֵהֶה', 'קבע': 'קֶבַע'}
ALTS = {'אמור': ['אֱמוֹר', 'אֶמוֹר', 'אֱמֹר', 'אֶמֹר'], 'ושאל': ['וּשְׁאַל', 'וּשְׁאָל', 'וּשְאַל'],
        'הרגש': ['הַרְגֵשׁ', 'הַרְגֵּשׁ', 'הַרְגֶשׁ'], 'זהה': ['זַהֵה', 'זָהֵה', 'זַהֶה'], 'קבע': ['קְבַע', 'קֲבַע', 'קְבַּע', 'קְוַע', 'כְּוַע']}
TOK = re.compile(r'^([^א-ת]*)(.*?)([^א-ת]*)$')
plain = lambda w: re.sub(r'[^א-ת]', '', w)
fixes = [f for f in json.load(open(os.path.join(HERE, 'nikud_fixes.json'))) if plain(f['sent'].split(' ')[f['word']]) in WRONG and (not os.environ.get('ONLY') or plain(f['sent'].split(' ')[f['word']]) == os.environ['ONLY'])]

def with_word(text, i, form):
    toks = masc(text).split(' '); pre, _, post = TOK.match(toks[i]).groups(); toks[i] = pre + form + post
    return ' '.join(toks)

async def one(sem, voice, f, fh):
    i, text = f['word'], f['sent']; w = plain(text.split(' ')[i]); n = len(text.split(' '))
    names = ['plain', 'plain2', 'wrong'] + ALTS[w]
    texts = [masc(text), masc(text), with_word(text, i, WRONG[w])] + [with_word(text, i, a) for a in ALTS[w]]
    async with sem:
        res = await asyncio.gather(*[record(voice, t) for t in texts])
    segs = {}
    for name, t, (data, words) in zip(names, texts, res):
        if data is None or len(words) != n: continue
        h = hashlib.sha1(f'{voice}|{t}'.encode()).hexdigest()[:12]
        open(f'{OUT}/mp3/{h}.mp3', 'wb').write(data)
        s, e = words[i]; A = pcm(data); segs[name] = (A[int(s * 16000): int(e * 16000)], h)
    row = {'voice': voice, 'word': w, 'i': i, 'sent': text, 'files': {k: v[1] for k, v in segs.items()}}
    if 'plain' in segs:
        row['to_plain'] = {k: round(distance(segs['plain'][0], v[0]), 1) for k, v in segs.items() if k != 'plain'}
    if 'wrong' in segs:
        row['to_wrong'] = {k: round(distance(segs['wrong'][0], v[0]), 1) for k, v in segs.items() if k != 'wrong'}
    fh.write(json.dumps(row, ensure_ascii=False) + '\n'); fh.flush()

async def main():
    sem = asyncio.Semaphore(4); fh = open(f'{OUT}/alt.jsonl', 'w')
    await asyncio.gather(*[one(sem, v, f, fh) for f in fixes for v in NAMES])
    print(len(fixes), 'sentences done')

asyncio.run(main())
