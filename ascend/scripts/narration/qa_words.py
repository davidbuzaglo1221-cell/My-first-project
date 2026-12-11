"""Word-level check of a book's narration with Hebrew ASR (ivrit-ai Whisper): how many of the script's words the
recognizer hears, and how far the word timings in <book>.json (used for the word-by-word captions) are from where the
recognizer places each word. Usage: qa_words.py <audio-dir> <books.json> <chapter-id> [<chapter-id> ...]
Prints one JSON line per chapter: match (share of script words heard, in order) and median/p90 timing offset (s)."""
import difflib, json, re, subprocess, sys, numpy as np
from faster_whisper import WhisperModel

D, BOOKS, ids = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3:]
m = WhisperModel(__import__('os').environ.get('ASR','ivrit-ai/whisper-large-v3-turbo-ct2'), device='cpu', compute_type='int8')
clean = lambda t: re.sub(r'[^א-ת]', '', re.sub(r'[֑-ׇ]', '', t))
for cid in ids:
    bk = next(b for b in BOOKS if any(t['id'] == cid for t in b['tracks']))
    tr = next(t for t in bk['tracks'] if t['id'] == cid)
    meta = json.load(open(f"{D}/{bk['book']}.json"))['tracks'][cid]
    sents = [s for p in tr['paras'] for s in p]
    # script words with their expected start in the book file (only where the timing list matches the words one to one)
    ref, when = [], []
    for i, s in enumerate(sents):
        toks = [clean(t) for t in s.split()]; toks = [t for t in toks if t]
        ws = meta['w'][i] if i < len(meta['w']) else []
        for j, t in enumerate(toks):
            ref.append(t); when.append(meta['o'] + meta['s'][i] + ws[j] if len(ws) == len(toks) else None)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', str(meta['o']), '-t', str(meta['d']), '-i', f"{D}/{bk['book']}.m4a",
                          '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
    pcm = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    segs, _ = m.transcribe(pcm, language='he', beam_size=int(__import__('os').environ.get('BEAM','5')), word_timestamps=True, vad_filter=False)
    hyp = [(clean(w.word), meta['o'] + w.start) for s in segs for w in s.words if clean(w.word)]
    sm = difflib.SequenceMatcher(None, ref, [h[0] for h in hyp], autojunk=False)
    matched, offs = 0, []
    for a, b, n in sm.get_matching_blocks():
        matched += n
        for k in range(n):
            if when[a + k] is not None: offs.append(abs(hyp[b + k][1] - when[a + k]))
    diff = [(' '.join(ref[i1:i2]), ' '.join(h[0] for h in hyp[j1:j2])) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != 'equal']
    print(json.dumps({'id': cid, 'words': len(ref), 'match': round(matched / len(ref), 4), 'timed': len(offs),
                      'median_off': round(float(np.median(offs)), 3) if offs else None,
                      'p90_off': round(float(np.percentile(offs, 90)), 3) if offs else None, 'diff': diff}, ensure_ascii=False), flush=True)
