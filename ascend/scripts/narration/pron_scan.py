"""Find the words the narrators read wrongly, without a human listening to 14 hours.
Each sentence is recorded twice with the live voice settings: as the app sends it today (plain text, masc.py forms)
and with full vowel marks from Phonikud (a contextual Hebrew diacritizer built on DictaBERT). The voice service marks
where every word starts and ends, so each word of the two recordings is compared (MFCC + dynamic time warping).
A word that sounds the same both ways is read as the diacritizer reads it; a word that sounds different is a
candidate for a wrong reading (or for a diacritizer mistake), and goes on a list for a person to judge.
Usage: pron_scan.py <shard> <shards>   (TTS_DIR holds books.json; writes $OUT/scan-<shard>.jsonl)"""
import asyncio, json, os, re, subprocess, sys
import numpy as np, librosa, edge_tts
from huggingface_hub import hf_hub_download
from phonikud_onnx import Phonikud
from masc import masc

SHARD, SHARDS = int(sys.argv[1]), int(sys.argv[2])
NAMES = {'hila': 'he-IL-HilaNeural', 'avri': 'he-IL-AvriNeural'}
RATE = os.environ.get('RATE', '+13%')  # the live settings (render_edge.py)
PITCH = {'avri': '-1Hz', 'hila': '+0Hz'}
OUT = os.environ.get('OUT', 'pron-out'); os.makedirs(OUT, exist_ok=True)
books = json.load(open(os.path.join(os.environ['TTS_DIR'], 'books.json')))
where = {}
for bk in books:
    for tr in bk['tracks']:
        for p in tr['paras']:
            for s in p: where.setdefault(s, tr['id'])
texts = list(where)[SHARD::SHARDS][:int(os.environ.get('LIMIT', '0')) or None]
pk = Phonikud(hf_hub_download('Phonikud/phonikud-onnx', 'phonikud-1.0.int8.onnx'))
EXTRA = re.compile('[ֽ֫|]')  # stress, vocal-shva and prefix marks: Phonikud's own, not standard niqqud
MALE = re.compile('([א-ת])([ְ-ׇ]*?)([ֹֻ])([ְ-ׇ]*)ו(?![ְ-ׇ])')
DAGESH = re.compile('([א-ת])([ְ-ׇ]*)')

def speak(v):
    """The voice reads marks literally: a qamats qatan (כׇּל) comes out as "kal" and a doubling dagesh (אַתָּה) is held
    twice as long. Spoken modern Hebrew has neither, so qamats qatan becomes holam and a dagesh stays only where it
    changes the sound (ב כ פ) or is the vav of shuruk."""
    v = v.replace('ׇ', 'ֹ')
    # holam and qubuts written before a vav letter (Phonikud's style) go on the vav itself: וֹ / וּ
    v = MALE.sub(lambda m: m[1] + m[2] + m[4] + 'ו' + ('ֹ' if m[3] == 'ֹ' else 'ּ'), v)
    return DAGESH.sub(lambda m: m.group(1) + (m.group(2) if m.group(1) in 'בכךפףו' else m.group(2).replace('ּ', '')), v)

def vocalize(text):
    """Full vowel marks, but second-person forms keep masc.py's masculine marks, as in the app."""
    voc = speak(EXTRA.sub('', pk.add_diacritics(text))).split(' ')
    plain = text.split(' ')
    if len(voc) != len(plain): return None
    return ' '.join(masc(p) if masc(p) != p else v for p, v in zip(plain, voc))

async def record(voice, text):
    for attempt in range(6):
        try:
            c = edge_tts.Communicate(text, NAMES[voice], rate=RATE, pitch=PITCH[voice], boundary='WordBoundary')
            data, words = b'', []
            async for ch in c.stream():
                if ch['type'] == 'audio': data += ch['data']
                elif ch['type'] == 'WordBoundary': words.append((ch['offset'] / 1e7, (ch['offset'] + ch['duration']) / 1e7))
            if len(data) > max(600, len(text) * 40): return data, words
        except Exception: pass
        await asyncio.sleep(2 + attempt * 3)
    return None, None

def pcm(data):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], input=data, capture_output=True).stdout
    return np.frombuffer(raw, np.float32)

def feats(w):
    if len(w) < 400: w = np.pad(w, (0, 400 - len(w)))
    m = librosa.feature.mfcc(y=w, sr=16000, n_mfcc=20, n_fft=400, hop_length=160)[1:]
    return (m - m.mean(1, keepdims=True))

def distance(a, b):
    D, wp = librosa.sequence.dtw(X=feats(a), Y=feats(b), metric='euclidean')
    return float(D[-1, -1] / len(wp))

async def one(sem, voice, text, voc, fh):
    async with sem:
        (a, wa), (b, wb) = await asyncio.gather(record(voice, masc(text)), record(voice, voc))
    if a is None or b is None: print('FAILED', voice, text[:40], flush=True); return
    plain = text.split(' ')
    if not (len(wa) == len(wb) == len(plain)):
        fh.write(json.dumps({'voice': voice, 'text': text, 'skip': f'{len(wa)}/{len(wb)}/{len(plain)} words'}, ensure_ascii=False) + '\n'); return
    A, B = pcm(a), pcm(b)
    cut = lambda w, s, e: w[int(s * 16000): int(e * 16000)]
    rows = []
    for i, ((s1, e1), (s2, e2)) in enumerate(zip(wa, wb)):
        rows.append([round(distance(cut(A, s1, e1), cut(B, s2, e2)), 2), round((e1 - s1) / max(0.01, e2 - s2), 2)])
    fh.write(json.dumps({'voice': voice, 'id': where[text], 'text': text, 'voc': voc, 'd': rows}, ensure_ascii=False) + '\n')

async def main():
    sem = asyncio.Semaphore(int(os.environ.get('CONC', '6')))
    fh = open(f'{OUT}/scan-{SHARD}.jsonl', 'w')
    jobs = []
    for i, t in enumerate(texts):
        voc = vocalize(t)
        if voc is None: fh.write(json.dumps({'text': t, 'skip': 'vocalize'}, ensure_ascii=False) + '\n'); continue
        for v in NAMES: jobs.append(one(sem, v, t, voc, fh))
    for k in range(0, len(jobs), 200):
        await asyncio.gather(*jobs[k:k + 200]); fh.flush(); print(f'{min(k + 200, len(jobs))}/{len(jobs)}', flush=True)
asyncio.run(main())
