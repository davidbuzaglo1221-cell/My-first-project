"""Re-record only the sentences whose voice text changed (nikud.py fixes), keeping every other recording.
Needs TTS_DIR with books.json and edge_cache_v2/ (the edge-cache-v2 branch). Runs on GitHub's runners.
  rerecord_fixed.py synth        -> refuses if any unchanged sentence is missing from the cache (no full re-record),
                                    then records the changed sentences for Hila and Avri
  rerecord_fixed.py asr <n>      -> before/after check on n changed sentences per voice with Hebrew Whisper
After synth: render_edge.py build <voice> with FORCE=1 rebuilds the books from the cache (old + new sentences)."""
import asyncio, hashlib, json, os, random, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import render_edge as R
from nikud import voice_text
from masc import masc

texts = list(dict.fromkeys(s for bk in R.books for tr in bk['tracks'] for p in tr['paras'] for s in p))
changed = [t for t in texts if voice_text(t) != masc(t)]
old_key = lambda v, t: os.path.join(R.CACHE, v, hashlib.sha1(f'{R.RATE}|{R.PITCH.get(v)}|{t}'.encode()).hexdigest() + '.mp3')


def synth():
    missing = {v: sum(not os.path.exists(R.key(v, t, R.RATE)) for t in texts if t not in set(changed)) for v in R.NATIVE}
    print(f'{len(texts)} sentences, {len(changed)} changed; unchanged missing from cache: {missing}', flush=True)
    if any(missing.values()): sys.exit('cache incomplete: refusing to re-record more than the fixed sentences')
    asyncio.run(R.synth_all({v: [(t, R.RATE) for t in changed] for v in R.NATIVE}))
    left = {v: sum(not os.path.exists(R.key(v, t, R.RATE)) for t in changed) for v in R.NATIVE}
    print('changed sentences still missing:', left, flush=True)
    if any(left.values()): sys.exit('some fixed sentences did not record')


def asr(n):
    import jiwer, numpy as np
    from faster_whisper import WhisperModel
    m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8', cpu_threads=4)
    clean = lambda t: re.sub(r'\s+', ' ', re.sub(r'[^א-ת ]', ' ', re.sub(r'[֑-ׇ]', '', t))).strip()
    def hear(path):
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
        segs, _ = m.transcribe(np.frombuffer(raw, np.int16).astype(np.float32) / 32768, language='he', beam_size=1)
        return clean(' '.join(s.text for s in segs))
    sample = random.Random(7).sample(changed, min(n, len(changed)))
    out = {'summary': {}, 'rows': []}
    for v in R.NATIVE:
        refs, before, after, sync = [], [], [], 0
        for t in sample:
            b, a = hear(old_key(v, t)), hear(R.key(v, t, R.RATE))
            toks = len([w for w in t.split() if re.search('[א-ת0-9]', w)])
            nw = len(json.load(open(R.key(v, t, R.RATE) + '.w.json')))
            refs.append(clean(t)); before.append(b); after.append(a); sync += nw == toks
            out['rows'].append({'voice': v, 'sent': t, 'sent_to_voice': voice_text(t), 'before': b, 'after': a, 'words': nw, 'tokens': toks})
        out['summary'][v] = {'n': len(sample), 'wer_before': round(jiwer.wer(refs, before), 4), 'wer_after': round(jiwer.wer(refs, after), 4),
                             'timings_match_after': f'{sync}/{len(sample)}'}
        print(v, out['summary'][v], flush=True)
    json.dump(out, open(os.path.join(R.TTS, 'asr.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    synth() if sys.argv[1] == 'synth' else asr(int(sys.argv[2]))
