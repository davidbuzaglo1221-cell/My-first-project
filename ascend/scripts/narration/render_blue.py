"""Library narration with BlueTTS, the free local Hebrew engine (MIT weights, voices CC BY 4.0), through the
global-voice-intelligence renderer: 3 takes per breath chunk (keeps the liveliest delivery with a falling statement),
pitch continuity across the whole book, 'lesson' style (fast, wide intonation, short pauses), masculine address.
Writes the same files the app already plays: public/audio/<voice>/<book>.m4a + <book>.json ({o, d, s, w} per chapter).
Word times: each breath chunk is synthesized on its own (exact), words inside a chunk are placed by their spoken
length and then snapped to the nearest dip in loudness, measured against Hebrew ASR with qa_words.py.

Usage: render_blue.py <app-voice> <blue-voice> [book-id ...]       e.g. render_blue.py yonatan jonathan atomic-habits
Env: PART/PARTS shard the books across runners; FORCE=1 rebuilds; GVI_TAKES (default 3); GVI_HOME, GVI_SKILL."""
import json, os, re, subprocess, sys
import numpy as np
SKILL = os.environ.get('GVI_SKILL', os.path.expanduser('~/.claude/skills/global-voice-intelligence'))
sys.path.insert(0, os.path.join(SKILL, 'scripts'))
import voice as gvi, textprep  # noqa: E402
from masc import masc  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
APPV, BLUEV = sys.argv[1], 'blue:' + sys.argv[2]
ONLY = set(sys.argv[3:])
STYLE = os.environ.get('STYLE', 'lesson')
if STYLE not in gvi.STYLES:  # the lesson style, in case the skill copy on this machine predates it
    gvi.STYLES[STYLE] = {**gvi.STYLES['podcast'], 'speed': 1.1, 'k': 1.35, 'sent_gap': 0.2, 'para_gap': 0.55, 'lufs': -16, 'target_range': 11}
ST = gvi.STYLES[STYLE]
SR = gvi.SR
BREATH, SENT_GAP, PARA_GAP, TRACK_GAP = 0.12, ST['sent_gap'], ST['para_gap'], 1.2
OUT = os.environ.get('AUDIO_OUT', os.path.join(HERE, '../../public/audio'))
books = json.load(open(os.environ.get('BOOKS', os.path.join(HERE, '../../voice-lab/books.json'))))
CHAIN = 'highpass=f=70,equalizer=f=3200:t=q:w=1.1:g=2,highshelf=f=7000:g=2,acompressor=threshold=-20dB:ratio=2:attack=8:release=160:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=9'
HEB = re.compile(r'[א-ת0-9A-Za-z]')

def weight(word):
    """Rough spoken length of a word: its letters, plus a little for the vowel every syllable adds."""
    return max(1, len(HEB.findall(word))) + 0.6

def envelope(w, hop=0.01):
    n = int(hop * SR)
    frames = w[: len(w) // n * n].reshape(-1, n)
    return np.sqrt((frames ** 2).mean(axis=1) + 1e-12)

def place_words(words, w):
    """Start time of each word inside one chunk: by spoken length, then moved (up to 0.12 s) to the quietest
    10 ms frame nearby, which is where a word boundary usually is."""
    if not words: return []
    env = envelope(w); dur = len(w) / SR
    ws = np.array([weight(x) for x in words], float)
    starts = np.concatenate([[0], np.cumsum(ws)[:-1]]) / ws.sum() * dur
    out = [0.0]
    for t in starts[1:]:
        i, r = int(t / 0.01), 12
        lo, hi = max(1, i - r), min(len(env) - 1, i + r)
        j = lo + int(np.argmin(env[lo:hi])) if hi > lo else i
        out.append(max(out[-1] + 0.08, j * 0.01))
    return [round(min(x, dur - 0.05), 2) for x in out]

def sentence(text):
    """One sentence -> (audio, word starts). Breath chunks are rendered on their own, so chunk starts are exact."""
    said = masc(text)
    chunks = textprep.chunks(textprep.prepare(said, 'he', None)) or [said]
    orig = text.split()
    per = [len(c.split()) for c in chunks]
    parts, starts, t = [], [], 0.0
    for ci, c in enumerate(chunks):
        w = gvi.synth_chunk(c, BLUEV, 'he', STYLE)
        med = gvi.chunk_median(w)
        if med: gvi.VOICE_MED.setdefault(BLUEV, []).append(med)
        ref = float(np.median(gvi.VOICE_MED[BLUEV][-400:])) if gvi.VOICE_MED.get(BLUEV) else None
        w = gvi.liven(w, ST['k'], ST['lift'], target_med=ref)
        parts.append((t, w)); t += len(w) / SR
        if ci < len(chunks) - 1:
            parts.append((t, np.zeros(int(BREATH * SR), np.float32))); t += BREATH
    audio = np.concatenate([p[1] for p in parts])
    speech = [p for p in parts if len(p[1]) and np.any(p[1])]
    if sum(per) == len(orig):  # the usual case: word counts line up chunk by chunk
        k = 0
        for (t0, w), n in zip(speech, per):
            starts += [round(t0 + x, 2) for x in place_words(orig[k:k + n], w)]; k += n
    else:  # numbers or abbreviations were spelled out: spread the original words over the whole sentence
        starts = place_words(orig, audio)
    return audio, starts

_asr = None
CLEAN = lambda t: re.sub(r'[^א-ת]', '', re.sub(r'[֑-ׇ]', '', t))

def align(track_audio, sents):
    """Snap word starts to where Hebrew ASR (ivrit-ai Whisper) hears each word. sents: [(sentence start, tokens, starts)].
    Matched words take the recognizer's time; the rest stay between their matched neighbours. Returns new starts."""
    global _asr
    if os.environ.get('ALIGN', '1') == '0': return [x[2] for x in sents]
    if _asr is None:
        from faster_whisper import WhisperModel
        _asr = WhisperModel(os.environ.get('ASR', os.path.join(gvi.HOME, 'models/ivrit-turbo')), device='cpu', compute_type='int8')
    pcm = np.interp(np.arange(0, len(track_audio) * 16000 // SR) * SR / 16000, np.arange(len(track_audio)), track_audio).astype(np.float32)
    segs, _ = _asr.transcribe(pcm, language='he', beam_size=1, word_timestamps=True, vad_filter=False, condition_on_previous_text=False)
    hyp = [(CLEAN(w.word), w.start) for sg in segs for w in sg.words if CLEAN(w.word)]
    ref, where = [], []
    for si, (t0, toks, _) in enumerate(sents):
        for j, tk in enumerate(toks):
            if CLEAN(tk): ref.append(CLEAN(tk)); where.append((si, j))
    import difflib
    sm = difflib.SequenceMatcher(None, ref, [h[0] for h in hyp], autojunk=False)
    out = [list(x[2]) for x in sents]
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            si, j = where[a + k]; t = hyp[b + k][1] - sents[si][0]
            if -0.05 < t < (sents[si][2][-1] + 2.0 if sents[si][2] else 2.0): out[si][j] = round(max(0.0, t), 2)
    for o in out:  # keep each sentence's word times rising
        for j in range(1, len(o)):
            if o[j] < o[j - 1] + 0.06: o[j] = round(o[j - 1] + 0.06, 2)
    return out

def build_book(bk):
    out = f'{OUT}/{APPV}'; os.makedirs(out, exist_ok=True)
    bid = bk['book']; m4a, meta = f'{out}/{bid}.m4a', f'{out}/{bid}.json'
    if os.path.exists(m4a) and os.path.exists(meta) and not os.environ.get('FORCE'): return
    chunks, cur, tracks = [], 0.0, {}
    for tr in bk['tracks']:
        start, segs, words, first, sents = cur, [], [], len(chunks), []
        for pi, para in enumerate(tr['paras']):
            for si, text in enumerate(para):
                a, ws = sentence(text)
                sents.append((round(cur - start, 2), text.split(), ws))
                segs.append(round(cur - start, 2)); words.append(ws); chunks.append(a); cur += len(a) / SR
                gap = PARA_GAP if si == len(para) - 1 else SENT_GAP
                chunks.append(np.zeros(int(gap * SR), np.float32)); cur += gap
        words = align(np.concatenate(chunks[first:]), sents)
        tracks[tr['id']] = {'o': round(start, 3), 'd': round(cur - start, 2), 's': segs, 'w': words}
        chunks.append(np.zeros(int(TRACK_GAP * SR), np.float32)); cur += TRACK_GAP
    raw = m4a + '.f32'; np.concatenate(chunks).astype(np.float32).tofile(raw)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
                    '-af', CHAIN, '-ar', str(SR), '-ac', '1', '-c:a', 'aac', '-b:a', os.environ.get('KBPS', '48') + 'k', '-movflags', '+faststart', m4a], check=True)
    os.remove(raw)
    json.dump({'voice': APPV, 'tracks': tracks}, open(meta, 'w'), ensure_ascii=False)
    print(APPV, bid, f'{cur:.0f}s', os.path.getsize(m4a) // 1024, 'KB', flush=True)

if __name__ == '__main__':
    k, n = int(os.environ.get('PART', '0')), int(os.environ.get('PARTS', '1'))
    todo = [b for b in books if not ONLY or b['book'] in ONLY][k::n]
    for bk in todo: build_book(bk)
    print('DONE', APPV, len(todo), flush=True)
