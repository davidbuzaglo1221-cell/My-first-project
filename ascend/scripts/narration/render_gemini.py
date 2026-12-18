"""Charon and Kore: Gemini 3.1 Flash TTS reads the books (14.12.2026, David chose them by ear).
They won both brackets of an independent blind Hebrew listening test (Hebrew TTS Bake-off 11/26) and replace Avri and Hila.
Gemini returns audio without word timings, so Hebrew Whisper (ivrit-ai) hears each chapter and the script's words are
matched to what it heard: sentence starts and per-word timings for the captions, the same format as render_edge.py.
The free API key allows few requests a day, so every chapter is cached (gemini-cache branch) and each run continues
where the last one stopped, until the day's quota runs out.
Usage: render_gemini.py synth          -> record chapters until the daily quota ends (cache)
       render_gemini.py build          -> books whose chapters are all recorded -> public/audio/<voice>/<book>.m4a + .json
       render_gemini.py selftest <mp3> <text> -> align a known recording and print the result"""
import base64, difflib, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request
import numpy as np
from nikud import voice_text  # masculine second person and the vowel fixes, same as the Edge voices
from masc import masc  # the same text without the vowel marks the sweep added (a fallback when Gemini refuses)

MODEL = os.environ.get('GEMINI_MODEL', 'gemini-3.1-flash-tts-preview')
# The free quota is counted per model, so each voice reads on its own model: Kore no longer waits for Charon to finish.
MODEL_B = os.environ.get('GEMINI_MODEL_KORE', 'gemini-2.5-flash-preview-tts')
MODELS = {'charon': MODEL, 'kore': MODEL_B}
# All the free quota of both models goes to one voice until its library is done, books split between the two models
# (even books on MODEL, odd on MODEL_B, so each book is one model throughout). The other voice gets what is left.
FOCUS = os.environ.get('FOCUS', 'charon')
CUR = MODEL  # the model the current requests go to


# Each book keeps the model it started on (part of the cache key), so new books can join anywhere on the shelf.
FIRST_40 = ['atomic-habits', 'deep-work', 'essentialism', 'cant-hurt-me', 'getting-things-done', 'peak', 'four-thousand-weeks', 'mindset', 'mans-search-for-meaning', 'meditations', 'as-a-man-thinketh', 'grit', 'power-of-now', 'outlive', 'charisma-myth', 'six-pillars-self-esteem', 'courage-to-be-disliked', 'feel-the-fear', 'daring-greatly', 'how-to-win-friends', 'crucial-conversations', 'nonviolent-communication', 'talk-like-ted', 'attached', 'thinking-fast-and-slow', 'laws-of-human-nature', 'what-every-body-is-saying', 'in-sheeps-clothing', 'emotional-intelligence', 'flow', 'seven-habits', 'start-with-why', 'extreme-ownership', 'psychology-of-money', 'rich-dad-poor-dad', 'richest-man-in-babylon', 'almanack-of-naval', 'never-split-the-difference', 'influence', 'made-to-stick']
_SHELF = None


def model_for(voice, i):
    global _SHELF
    if voice != FOCUS:
        return MODELS[voice]
    _SHELF = _SHELF or [b['book'] for b in books()]
    bid = _SHELF[i]
    side = FIRST_40.index(bid) % 2 if bid in FIRST_40 else sum(map(ord, bid)) % 2
    return (MODEL, MODEL_B)[side]
VOICES = {'charon': 'Charon', 'kore': 'Kore'}
REPLACES = {'charon': 'avri', 'kore': 'hila'}  # a finished book in the new voice takes the old voice's file out (Pages size)
STYLE = ('Read the following Hebrew text aloud as a warm, charismatic Israeli narrator, like a close friend who believes in '
         'the listener: natural, alive and confident, unhurried, with real pauses between sentences and paragraphs. '
         'Read only the text itself.')
TTS = os.environ.get('TTS_DIR', '/home/user/tts')
CACHE = os.path.join(TTS, 'gemini_cache')
OUT = os.environ.get('AUDIO_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/audio'))
SAMPLES = os.path.join(OUT, '../voices')
SR = 24000
TRACK_GAP = 1.2
CHAIN = 'highpass=f=60,acompressor=threshold=-22dB:ratio=1.6:attack=12:release=200:makeup=1.5,loudnorm=I=-16:TP=-1.5:LRA=11'
HEB = re.compile(r'[א-ת]+')
norm = lambda w: ''.join(HEB.findall(re.sub(r'[֑-ׇ]', '', w)))


class DailyQuota(Exception):
    pass


def books():
    return json.load(open(os.path.join(TTS, 'books.json')))


def track_text(tr):
    return '\n\n'.join(' '.join(voice_text(s) for s in p) for p in tr['paras'])


def key(voice, tr, model):
    h = hashlib.sha1(f'{model}|{voice}|{STYLE}|{track_text(tr)}'.encode()).hexdigest()
    return os.path.join(CACHE, voice, h)


class Refused(Exception):
    """Gemini answered without audio (finishReason SAFETY, OTHER...): the same text is refused again, so it is split."""


REQUESTS = 0


def tts(text, voice, style=None, lang=None):
    global REQUESTS
    speech = {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': VOICES[voice]}}}
    if lang:
        speech['languageCode'] = lang
    body = {'contents': [{'parts': [{'text': f'{style or STYLE}\n\n{text}'}]}],
            'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': speech}}
    req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{CUR}:generateContent',
                                 data=json.dumps(body).encode(), method='POST',
                                 headers={'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
    for attempt in range(4):
        try:
            REQUESTS += 1
            r = json.load(urllib.request.urlopen(req, timeout=600))
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')
            if e.code == 429 and re.search(r'per ?day|PerDay|daily', msg, re.I):
                raise DailyQuota(msg[:300])
            if e.code in (429, 500, 502, 503, 504):
                time.sleep(65)  # per-minute limit or a busy server: wait it out
                continue
            raise RuntimeError(f'Gemini {e.code}: {msg[:400]}')
        except (urllib.error.URLError, TimeoutError) as e:
            print('NETWORK', repr(e)[:200], flush=True)
            time.sleep(20)
            continue
        c = (r.get('candidates') or [{}])[0]
        parts = (c.get('content') or {}).get('parts') or []
        audio = next((p['inlineData'] for p in parts if 'inlineData' in p), None)
        if audio:
            mime = audio.get('mimeType', '')
            rate = int(re.search(r'rate=(\d+)', mime).group(1)) if 'rate=' in mime else SR
            return np.frombuffer(base64.b64decode(audio['data']), np.int16).astype(np.float32) / 32768, rate
        why = f"finish={c.get('finishReason')} feedback={r.get('promptFeedback')} text={[p.get('text', '')[:120] for p in parts if 'text' in p]}"
        if c.get('finishReason') in ('SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION') or attempt >= 1:
            raise Refused(why)
        print('NO AUDIO, trying again', why, flush=True)
        time.sleep(20)
    raise RuntimeError('Gemini: no answer after 4 attempts')


def silence(sec, rate):
    return np.zeros(int(sec * rate), np.float32)


# Whole chapters are always refused (2 of 2 so far) and single paragraphs cost a request each, which ate the free quota
# in one chapter a day. So paragraphs go in groups; a refused group halves the group size for the rest of the run.
GROUP = int(os.environ.get('GROUP', '6'))


def speak_para(para, voice):
    """One paragraph: with vowel marks, then without, then sentence by sentence. None when a sentence stays refused."""
    for label, text in (('nikud', ' '.join(voice_text(s) for s in para)), ('plain', ' '.join(masc(s) for s in para))):
        try:
            return [tts(text, voice)]
        except Refused as e:
            print(f'  paragraph refused ({label}):', str(e)[:160], flush=True)
    got = []
    for sent in para:
        try:
            got.append(tts(masc(sent), voice))
        except Refused as e:
            print('  SENTENCE REFUSED:', sent[:80], str(e)[:120], flush=True)
            return None
    return got


def speak_group(paras, voice):
    """A run of paragraphs in one request, as one piece; split in halves when refused, down to single paragraphs."""
    global GROUP
    if len(paras) == 1:
        got = speak_para(paras[0], voice)
        return None if got is None else [got]
    try:
        return [[tts('\n\n'.join(' '.join(voice_text(s) for s in p) for p in paras), voice)]]
    except Refused as e:
        step = max(1, len(paras) // 2)
        GROUP = min(GROUP, step)
        print(f'  group of {len(paras)} refused -> groups of {step}:', str(e)[:120], flush=True)
    out = []
    for i in range(0, len(paras), step):  # a local step: GROUP may shrink again inside
        got = speak_group(paras[i:i + step], voice)
        if got is None:
            return None
        out += got
    return out


def speak(tr, voice):
    """The chapter in groups of paragraphs. Pieces are joined with the pauses of the Edge narration (a group already
    carries its own paragraph pauses). None when a sentence stays refused."""
    pieces = []
    paras = tr['paras']
    i = 0
    while i < len(paras):
        n = GROUP
        got = speak_group(paras[i:i + n], voice)
        if got is None:
            return None
        pieces += got
        i += n
    out, rate = [], pieces[0][0][1]
    for got in pieces:
        for k, (w, _) in enumerate(got):
            out += [w, silence(0.11, rate)] if k < len(got) - 1 else [w]
        out.append(silence(0.42, rate))
    return np.concatenate(out[:-1]), rate


_wm = None


def whisper():
    global _wm
    if _wm is None:
        from faster_whisper import WhisperModel
        _wm = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8')
    return _wm


def resample16k(w, rate):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-f', 'f32le', '-ar', '16000', '-'],
                       input=w.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(p.stdout, np.float32)


def align(w, rate, sents):
    """Sentence starts and per-word starts (relative to the sentence) for the script's sentences, from what Whisper heard."""
    segs, _ = whisper().transcribe(resample16k(w, rate), language='he', word_timestamps=True, beam_size=5)
    heard = [(norm(x.word), x.start) for s in segs for x in (s.words or [])]
    heard = [h for h in heard if h[0]]
    script = [(si, norm(word)) for si, s in enumerate(sents) for word in s.split()]
    t = [None] * len(script)
    sm = difflib.SequenceMatcher(a=[x[1] for x in script], b=[h[0] for h in heard], autojunk=False)
    matched = 0
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == 'equal' or (op == 'replace' and i2 - i1 == j2 - j1):
            for k in range(i2 - i1):
                t[i1 + k] = heard[j1 + k][1]
            matched += (i2 - i1) if op == 'equal' else 0
    known = [i for i, v in enumerate(t) if v is not None]
    dur = len(w) / rate
    for i in range(len(t)):  # words Whisper did not hear: between their neighbours
        if t[i] is None:
            lo = max([k for k in known if k < i], default=None)
            hi = min([k for k in known if k > i], default=None)
            a, b = (t[lo] if lo is not None else 0.0), (t[hi] if hi is not None else dur)
            ia, ib = (lo if lo is not None else -1), (hi if hi is not None else len(t))
            t[i] = a + (b - a) * (i - ia) / (ib - ia)
    for i in range(1, len(t)):
        t[i] = max(t[i], t[i - 1])
    starts, words = [], []
    for si, s in enumerate(sents):
        idx = [i for i, x in enumerate(script) if x[0] == si]
        st = max(0.0, t[idx[0]] - 0.08) if idx else (starts[-1] if starts else 0.0)
        starts.append(round(st, 2))
        words.append([round(max(0.0, t[i] - st), 2) for i in idx])
    quality = {'matched': round(matched / max(1, len(script)), 3), 'heard_ratio': round(len(heard) / max(1, len(script)), 3)}
    return starts, words, quality


def good(q):
    # most words heard as written, and nothing long read that is not in the script (such as the instruction itself)
    return q['matched'] >= 0.8 and q['heard_ratio'] <= 1.12


def save(path, w, rate, starts, words, q):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-',
                    '-c:a', 'libopus', '-b:a', '64k', path + '.ogg'], input=w.astype(np.float32).tobytes(), check=True)
    json.dump({'rate': rate, 'd': round(len(w) / rate, 2), 's': starts, 'w': words, 'q': q, 'model': CUR},
              open(path + '.json', 'w'))


# David's picks are recorded first (16.12.2026); the model still follows the book's place in books.json, so the cache keeps.
PRIORITY = ['laws-of-human-nature', 'what-every-body-is-saying', 'in-sheeps-clothing']
rank = lambda bid: PRIORITY.index(bid) if bid in PRIORITY else len(PRIORITY)


def order(voice, model):
    """Book by book (David's picks, then flagship books, as in books.json), chapter by chapter: the books this voice reads on this model."""
    for i, bk in sorted(enumerate(books()), key=lambda x: rank(x[1]['book'])):
        if model_for(voice, i) == model:
            for tr in bk['tracks']:
                yield bk, voice, tr


def synth():
    """The focus voice on both models, then the other voice on its own; each job ends at its model's daily quota,
    and a job that fails does not stop the next."""
    global GROUP
    jobs = [(FOCUS, MODEL), (FOCUS, MODEL_B)] + [(v, MODELS[v]) for v in VOICES if v != FOCUS]
    for v, m in jobs:
        GROUP = int(os.environ.get('GROUP', '6'))
        print(f'== {v} on {m}', flush=True)
        try:
            synth_voice(v, m)
        except Exception as e:  # e.g. a model name Google no longer serves
            print(f'{v} STOPPED:', repr(e)[:300], flush=True)
    print('SYNTH DONE', REQUESTS, 'requests', flush=True)
    return REQUESTS


def synth_voice(voice, model):
    global CUR
    CUR = model
    limit, pause = int(os.environ.get('MAX_REQ', '1000')), float(os.environ.get('PAUSE', '21'))
    for bk, v, tr in order(voice, model):
        p = key(v, tr, model)
        if os.path.exists(p + '.json'):
            continue
        if REQUESTS >= limit:
            break
        sents = [s for para in tr['paras'] for s in para]
        best = None
        for attempt in range(2):
            try:
                got = speak(tr, v)
            except DailyQuota as e:
                print(f'DAILY QUOTA REACHED for {v} after', REQUESTS, 'requests:', str(e)[:160], flush=True)
                return
            if got is None:
                break
            w, rate = got
            starts, words, q = align(w, rate, sents)
            print(v, tr['id'], f'{len(w) / rate:.0f}s', q, f'requests so far {REQUESTS}', flush=True)
            if best is None or q['matched'] > best[4]['matched']:
                best = (w, rate, starts, words, q)
            if good(q):
                break
            time.sleep(pause)
        if best and best[4]['matched'] >= 0.7:
            save(p, *best)
        else:
            print('REJECTED', v, tr['id'], best and best[4], flush=True)
        time.sleep(pause)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def build():
    built = []
    for i, bk in enumerate(books()):
        for v in VOICES:
            bid = bk['book']
            paths = [key(v, tr, model_for(v, i)) for tr in bk['tracks']]
            if not all(os.path.exists(p + '.json') for p in paths):
                continue
            out = f'{OUT}/{v}'
            os.makedirs(out, exist_ok=True)
            m4a, meta = f'{out}/{bid}.m4a', f'{out}/{bid}.json'
            if os.path.exists(m4a) and os.path.exists(meta) and not os.environ.get('FORCE'):
                continue
            chunks, cur, tracks = [], 0.0, {}
            for tr, p in zip(bk['tracks'], paths):
                j = json.load(open(p + '.json'))
                a = decode(p + '.ogg')
                d = len(a) / SR
                tracks[tr['id']] = {'o': round(cur, 3), 'd': round(d, 2), 's': j['s'], 'w': j['w']}
                chunks += [a, np.zeros(int(TRACK_GAP * SR), np.float32)]
                cur += d + TRACK_GAP
            raw = m4a + '.f32'
            np.concatenate(chunks).astype(np.float32).tofile(raw)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw, '-af', CHAIN,
                            '-ar', str(SR), '-ac', '1', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', m4a], check=True)
            os.remove(raw)
            json.dump({'voice': v, 'tracks': tracks}, open(meta, 'w'), ensure_ascii=False)
            for ext in ('m4a', 'json', 'mp3'):  # the old voice's copy of this book leaves the site
                old = f'{OUT}/{REPLACES[v]}/{bid}.{ext}'
                if os.path.exists(old):
                    os.remove(old)
            sample = os.path.join(SAMPLES, f'{v}.mp3')
            if not os.path.exists(sample):  # the voice card's sample: the opening sentences of the first finished book
                first = tracks[bk['tracks'][0]['id']]
                end = next((s for s in first['s'] if s >= 16), min(24, first['d']))
                os.makedirs(SAMPLES, exist_ok=True)
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', m4a, '-t', str(end), '-af', 'afade=t=out:st=%.2f:d=0.6' % max(0, end - 0.6),
                                '-c:a', 'libmp3lame', '-b:a', '96k', sample], check=True)
            built.append(f'{v}/{bid}')
            print('BUILT', v, bid, f'{cur:.0f}s', os.path.getsize(m4a) // 1024, 'KB', flush=True)
    return built


def progress():
    total = sum(len(bk['tracks']) for bk in books())
    for v in VOICES:
        n = sum(1 for i, bk in enumerate(books()) for tr in bk['tracks'] if os.path.exists(key(v, tr, model_for(v, i)) + '.json'))
        print(f'{v}: {n}/{total} chapters recorded', flush=True)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'probe':  # one short sentence: checks the key, the model and the voice for one request of the quota
        w, rate = tts('שלום, זה מבחן קצר של הקול.', 'charon')
        print('PROBE OK', rate, round(len(w) / rate, 2), 'seconds of audio', flush=True)
    elif cmd == 'synth':
        synth()
        progress()
    elif cmd == 'build':
        print('built:', build())
    elif cmd == 'progress':
        progress()
    elif cmd == 'selftest':
        mp3, text = sys.argv[2], sys.argv[3]
        a = decode(mp3)
        sents = re.findall(r'[^.!?]+[.!?]?', text)
        sents = [s.strip() for s in sents if s.strip()]
        starts, words, q = align(a, SR, sents)
        print(json.dumps({'starts': starts, 'q': q, 'words0': words[0], 'counts': [len(x) for x in words]}, ensure_ascii=False))
        assert len(starts) == len(sents) and all(len(words[i]) == len(sents[i].split()) for i in range(len(sents)))
        assert starts == sorted(starts) and good(q), q
        # a reading that adds the instruction is caught
        assert not good({'matched': 0.9, 'heard_ratio': 1.4})
        print('SELFTEST OK')
