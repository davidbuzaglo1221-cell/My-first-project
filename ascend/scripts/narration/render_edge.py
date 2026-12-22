"""Human-sounding narration with Microsoft's Hebrew neural voices (Avri, Hila).
Every sentence is synthesized once per voice and cached; books are then assembled into one file per book
with exact sentence times. 'duo' alternates the two voices by paragraph, like two friends talking.
Usage: render_edge.py synth            -> fill the cache for both voices
       render_edge.py build <voice>    -> avri | hila | duo  -> public/audio/<voice>/<book>.mp3 + .json"""
import asyncio, hashlib, json, os, subprocess, sys, numpy as np
import certifi
if os.path.exists('/root/.ccr/ca-bundle.crt'): certifi.where = lambda: '/root/.ccr/ca-bundle.crt'  # the session proxy's CA
import edge_tts
from prosody import liven  # livelier intonation, measured against Hebrew listener votes
from masc import masc  # second-person words read in the masculine (David is a man)
from nikud import voice_text  # vowel marks for the voice only (screen text and captions unchanged)
# 11.12.2026, David: 'make it with niqqud, Hebrew is a hard language'. See nikud.py: vowels go on the words that need
# them. A sentence whose voice text is unchanged keeps its old cache key, so only fixed sentences are re-recorded.
# Chosen by measurement (see voice research): fewer pronunciation errors on joined Hebrew words and more
# natural intonation than Avri/Hila, scored with a preference model trained on 2,257 Hebrew listener votes.
VOICES = {'maya': 'en-US-EmmaMultilingualNeural', 'yoav': 'en-US-BrianMultilingualNeural'}
# 30.11.2026, David: the multilingual voices and the clones do not sound like native Hebrew speakers. Native he-IL voices now.
NATIVE = {'hila': 'he-IL-HilaNeural', 'avri': 'he-IL-AvriNeural'}
VOICES = {**VOICES, **NATIVE} if os.environ.get('ALL') else {k: v for k, v in NATIVE.items() if k in os.environ.get('ONLY', 'hila,avri').split(',')}
RATE = os.environ.get('RATE', '+13%')
# 04.12.2026, David: 'alive at 50%, I want 100%', then 'that is childish: alive but mature'. Life comes from wider intonation
# (prosody.py) and pace, never from a higher voice: the pitch stays at the voice's own adult level.
PITCH = {'avri': os.environ.get('PITCH_AVRI', '-1Hz'), 'hila': os.environ.get('PITCH_HILA', '+0Hz')}
TTS = os.environ.get('TTS_DIR', '/home/user/tts')
CACHE = os.path.join(TTS, 'edge_cache_v2')
OUT = os.environ.get('AUDIO_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/audio'))
SR = 24000
SENT_GAP, PARA_GAP, TRACK_GAP = 0.11, 0.42, 1.2
books = json.load(open(os.path.join(TTS, 'books.json')))
if os.environ.get('BOOKS'):  # limit a run to these books (comma-separated ids), e.g. a re-record of a few fixed sentences
    books = [b for b in books if b['book'] in os.environ['BOOKS'].split(',')]

def spoken_text(voice, text):
    return voice_text(text, voice) if voice in NATIVE else masc(text)

def key(voice, text, rate='+0%', sent=None):
    sent = spoken_text(voice, text) if sent is None else sent
    tag = f'|{sent}' if sent != masc(text) else ''  # a changed reading gets its own cache entry; old ones stay
    return os.path.join(CACHE, voice, hashlib.sha1(f'{rate}|{PITCH.get(voice)}|{text}{tag}'.encode()).hexdigest() + '.mp3')

async def synth_one(sem, voice, text, rate='+0%', sent=None):
    sent = spoken_text(voice, text) if sent is None else sent
    path = key(voice, text, rate, sent)
    if os.path.exists(path) and os.path.exists(path + '.w.json') and os.path.getsize(path) > max(600, len(text) * 80): return
    async with sem:
        for attempt in range(25):  # 22.12.2026: the service answered 'no audio' to about half the requests, at random
            try:
                c = edge_tts.Communicate(sent, VOICES[voice], rate=rate, pitch=PITCH.get(voice, '+0Hz'), boundary='WordBoundary')
                data, words = b'', []
                async for ch in c.stream():
                    if ch['type'] == 'audio': data += ch['data']
                    elif ch['type'] == 'WordBoundary': words.append(round(ch['offset'] / 1e7, 3))
                if len(data) > max(600, len(text) * 80):  # a much shorter stream is a cut-off recording
                    open(path + '.tmp', 'wb').write(data); os.replace(path + '.tmp', path)
                    json.dump(words, open(path + '.w.json', 'w')); return
            except Exception as e:
                await asyncio.sleep(min(2 + attempt, 10))
        print('FAILED', voice, text[:40], flush=True)

async def synth_all(texts_by_voice):
    # workers take sentences strictly in book order, so whole books finish early and can ship
    n = int(os.environ.get('CONC', '8'))
    queue = [(v, *item) for v, items in texts_by_voice.items() for item in items]  # item: (text, rate[, voice text])
    total, done = len(queue), 0
    it = iter(queue)
    async def worker():
        nonlocal done
        sem = asyncio.Semaphore(1)
        for v, *rest in it:
            await synth_one(sem, v, *rest); done += 1
            if done % 250 == 0: print(f'{done}/{total}', flush=True)
    await asyncio.gather(*[worker() for _ in range(n)])

def pcm(path, with_start=False):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
    w = np.frombuffer(raw, np.float32)
    idx = np.where(np.abs(w) > 0.004)[0]
    start = max(0, idx[0] - 240) if len(idx) else 0
    out = w[start: idx[-1] + 1200] if len(idx) else w
    return (out, start / SR) if with_start else out

def word_times(path, trimmed):
    """Word start times inside the trimmed sentence, from the voice service's word boundaries."""
    try: ws = json.load(open(path + '.w.json'))
    except Exception: return []
    return [round(max(0.0, t - trimmed), 2) for t in ws]

# 11.12.2026, David: 'sounds hoarse'. The treble boosts (+2.5 dB at 3.2 kHz, +3 dB above 7 kHz) lifted the 48 kbps source's
# coding noise, and 40k AAC added more. A gentle chain at 64k raised the harmonics-to-noise ratio on Hila's atomic-habits
# from 9.8 to 11.2 dB (96k gave no more). Same voices, same intonation, same word timings.
CHAIN = 'highpass=f=60,acompressor=threshold=-22dB:ratio=1.6:attack=12:release=200:makeup=1.5,loudnorm=I=-16:TP=-1.5:LRA=11'

def ready(voice, bk):
    r = RATE if voice in NATIVE else '+0%'
    return all(os.path.exists(key(voice, t, r)) for tr in bk['tracks'] for p in tr['paras'] for t in p)

def build(voice, only_ready=False):
    out = f'{OUT}/{voice}'; os.makedirs(out, exist_ok=True)
    k, n = int(os.environ.get('PART', '0')), int(os.environ.get('PARTS', '1'))
    for bk in books[k::n]:
        bid = bk['book']; mp3, meta = f'{out}/{bid}.m4a', f'{out}/{bid}.json'  # AAC in MP4: exact seeking in Safari
        if os.path.exists(mp3) and os.path.exists(meta) and not os.environ.get('FORCE'): continue
        if only_ready and not ready(voice, bk): continue
        chunks, cur, tracks, para_n = [], 0.0, {}, 0
        for tr in bk['tracks']:
            start, segs, words = cur, [], []
            for para in tr['paras']:
                v = voice if voice != 'duo' else ('maya' if para_n % 2 == 0 else 'yoav')
                para_n += 1
                for si, text in enumerate(para):
                    kp = key(v, text, RATE if v in NATIVE else '+0%')
                    raw_w, trimmed = pcm(kp, with_start=True)
                    w = liven(raw_w, SR, v); segs.append(round(cur - start, 2)); words.append(word_times(kp, trimmed)); chunks.append(w); cur += len(w) / SR
                    gap = PARA_GAP if si == len(para) - 1 else SENT_GAP
                    chunks.append(np.zeros(int(gap * SR), np.float32)); cur += gap
            tracks[tr['id']] = {'o': round(start, 3), 'd': round(cur - start, 2), 's': segs, 'w': words}
            chunks.append(np.zeros(int(TRACK_GAP * SR), np.float32)); cur += TRACK_GAP
        raw = mp3 + '.f32'; np.concatenate(chunks).astype(np.float32).tofile(raw)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
                        '-af', CHAIN, '-ar', str(SR), '-ac', '1', '-c:a', 'aac', '-b:a', os.environ.get('KBPS', '64') + 'k', '-movflags', '+faststart', mp3], check=True)
        old = f'{out}/{bid}.mp3'
        if os.path.exists(old): os.remove(old)
        os.remove(raw)
        json.dump({'voice': voice, 'tracks': tracks}, open(meta, 'w'), ensure_ascii=False)
        print(voice, bid, f'{cur:.0f}s', os.path.getsize(mp3) // 1024, 'KB', flush=True)
    print('DONE', voice, flush=True)

if __name__ == '__main__':
    if sys.argv[1] == 'synth':
        # book by book, so finished books can be built and shipped while the rest records
        texts = list(dict.fromkeys(s for bk in books for tr in bk['tracks'] for p in tr['paras'] for s in p))
        k, n = int(os.environ.get('PART', '0')), int(os.environ.get('PARTS', '1'))  # shards for parallel runners
        texts = texts[k::n]
        for v in VOICES: os.makedirs(f'{CACHE}/{v}', exist_ok=True)
        asyncio.run(synth_all({v: [(t, RATE) for t in texts] for v in VOICES}))
        print('SYNTH DONE', flush=True)
    elif sys.argv[1] == 'ready':
        build(sys.argv[2], only_ready=True)
    else:
        build(sys.argv[2])
