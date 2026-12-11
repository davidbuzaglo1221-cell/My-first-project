"""Niqqud for the narration, made and measured on GitHub's runners (the model and voice hosts are reachable there).

  nikud_lab.py vocalize <books.json> <out.json> <shard> <shards>   -> {sentence: vocalized} for a slice of the library
  nikud_lab.py ab <books.json> <outdir> <chapter-id> ...           -> A/B test: each sentence read plain and with
      niqqud by Hila and Avri, transcribed by Hebrew Whisper (ivrit-ai). Reports word error per variant, and whether
      the voice's word timings still match the screen words one to one (needed for the captions).
"""
import asyncio, json, os, re, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from nikud import standard, voice_text
from masc import masc


def phonikud():
    from huggingface_hub import hf_hub_download
    from phonikud_onnx import Phonikud
    return Phonikud(hf_hub_download('Phonikud/phonikud-onnx', 'phonikud-1.0.int8.onnx'))


def sentences(books, ids=None):
    out = []
    for bk in books:
        for tr in bk['tracks']:
            if ids is None or tr['id'] in ids:
                out += [s for p in tr['paras'] for s in p]
    return list(dict.fromkeys(out))


def vocalize(argv):
    books, out, k, n = json.load(open(argv[0])), argv[1], int(argv[2]), int(argv[3])
    pk, res, t0 = phonikud(), {}, time.time()
    mine = sentences(books)[k::n]
    for i, s in enumerate(mine):
        res[s] = standard(pk.add_diacritics(s))
        if i % 200 == 0: print(f'{i}/{len(mine)} {time.time() - t0:.0f}s', flush=True)
    json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False)


NAMES = {'hila': 'he-IL-HilaNeural', 'avri': 'he-IL-AvriNeural'}
PITCH = {'avri': '-1Hz', 'hila': '+0Hz'}


async def speak(text, voice, path):
    import edge_tts
    for attempt in range(5):
        try:
            c = edge_tts.Communicate(text, NAMES[voice], rate='+13%', pitch=PITCH[voice], boundary='WordBoundary')
            data, words = b'', 0
            async for ch in c.stream():
                if ch['type'] == 'audio': data += ch['data']
                elif ch['type'] == 'WordBoundary': words += 1
            if len(data) > 600:
                open(path, 'wb').write(data); return words
        except Exception:
            await asyncio.sleep(2 + 3 * attempt)
    return -1


def ab(argv):
    import jiwer, numpy as np
    from faster_whisper import WhisperModel
    books, out, ids = json.load(open(argv[0])), argv[1], set(argv[2:])
    os.makedirs(out, exist_ok=True)
    sents = sentences(books, ids)
    variants = {'plain': [masc(s) for s in sents], 'nikud': [voice_text(s) for s in sents]}
    toks = [len([t for t in s.split() if re.search('[א-ת0-9A-Za-z]', t)]) for s in sents]
    words = {}
    voices = os.environ.get('VOICES', 'hila,avri').split(',')
    async def run():
        for voice in voices:
            for var, texts in variants.items():
                os.makedirs(f'{out}/{voice}/{var}', exist_ok=True)
                words[(voice, var)] = await asyncio.gather(*[speak(t, voice, f'{out}/{voice}/{var}/{i:03d}.mp3') for i, t in enumerate(texts)])
    asyncio.run(run())
    m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8', cpu_threads=4)
    clean = lambda t: re.sub(r'\s+', ' ', re.sub(r'[^א-ת ]', ' ', re.sub(r'[֑-ׇ]', '', t))).strip()
    def load(path):
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
        return np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    rows, summary = [], {}
    for voice in voices:
        for var in variants:
            refs, hyps, sync = [], [], 0
            for i, s in enumerate(sents):
                segs, _ = m.transcribe(load(f'{out}/{voice}/{var}/{i:03d}.mp3'), language='he', beam_size=1)
                hyp = clean(' '.join(x.text for x in segs)); ref = clean(s)
                refs.append(ref); hyps.append(hyp); sync += words[(voice, var)][i] == toks[i]
                rows.append({'voice': voice, 'var': var, 'i': i, 'sent': s, 'sent_to_voice': variants[var][i], 'hyp': hyp,
                             'wer': round(jiwer.wer(ref, hyp), 3), 'boundaries': words[(voice, var)][i], 'tokens': toks[i]})
            summary[f'{voice}/{var}'] = {'wer': round(jiwer.wer(refs, hyps), 4), 'cer': round(jiwer.cer(refs, hyps), 4),
                                         'timings_match': f'{sync}/{len(sents)}'}
            print(voice, var, summary[f'{voice}/{var}'], flush=True)
    json.dump({'summary': summary, 'sentences': len(sents), 'rows': rows}, open(f'{out}/ab-{"-".join(voices)}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    {'vocalize': vocalize, 'ab': ab}[sys.argv[1]](sys.argv[2:])
