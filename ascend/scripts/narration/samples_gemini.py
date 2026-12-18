"""Hebrew samples of every Gemini voice, so David can choose by ear which voices read the library (18.12.2026).
Each voice reads the same opening of Atomic Habits with the narration style of render_gemini.py.
The TTS models are tried newest first; a model at its daily quota (or not open to this key) hands over to the next.
Output: ascend/voice-lab/gemini-samples/<voice>.mp3 and index.json (voice -> model, seconds)."""
import json, os, re, subprocess, sys, urllib.request
import numpy as np
import render_gemini as rg

ORDER = ['Orus', 'Fenrir', 'Puck', 'Enceladus', 'Iapetus', 'Algieba', 'Alnilam', 'Sadaltager', 'Schedar', 'Achird',
         'Zubenelgenubi', 'Rasalgethi', 'Umbriel', 'Algenib',
         'Aoede', 'Leda', 'Zephyr', 'Callirrhoe', 'Autonoe', 'Despina', 'Erinome', 'Laomedeia', 'Achernar', 'Gacrux',
         'Pulcherrima', 'Vindemiatrix', 'Sadachbia', 'Sulafat', 'Charon', 'Kore']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../voice-lab/gemini-samples')


def tts_models():
    req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
                                 headers={'x-goog-api-key': os.environ['GEMINI_API_KEY']})
    names = [m['name'].split('/')[-1] for m in json.load(urllib.request.urlopen(req))['models'] if 'tts' in m['name']]
    ver = lambda n: [float(x) for x in re.findall(r'gemini-(\d+(?:\.\d+)?)', n)] or [0]
    # newest first; flash before pro of the same version (the library is recorded on flash)
    return sorted(names, key=lambda n: (-ver(n)[0], 'pro' in n, 'preview' in n))


def passage():
    tr = next(b for b in rg.books() if b['book'] == 'atomic-habits')['tracks'][0]
    sents, n = [], 0
    for s in (s for p in tr['paras'] for s in p):
        sents.append(s); n += len(s)
        if n >= 260:
            break
    return sents


def main():
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, 'index.json')
    idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
    models = tts_models()
    print('TTS models:', models, flush=True)
    sents = passage()
    text = ' '.join(rg.voice_text(s) for s in sents)
    print('passage:', ' '.join(sents), flush=True)
    todo = [v for v in ORDER if v.lower() not in idx and v not in (os.environ.get('SKIP', '').split(','))]
    for m in models:
        rg.CUR = m
        while todo:
            v = todo[0]
            rg.VOICES[v.lower()] = v
            try:
                w, rate = rg.tts(text, v.lower())
            except rg.DailyQuota as e:
                print(m, 'daily quota:', str(e)[:120], flush=True); break
            except (rg.Refused, RuntimeError) as e:
                print(m, v, 'failed:', str(e)[:200], flush=True); break
            dst = os.path.join(OUT, v.lower() + '.mp3')
            p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-',
                                '-af', 'highpass=f=60,loudnorm=I=-16:TP=-1.5', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '96k', dst],
                               input=w.astype(np.float32).tobytes())
            idx[v.lower()] = {'voice': v, 'model': m, 'sec': round(len(w) / rate, 1)}
            json.dump(idx, open(idx_path, 'w'), indent=1)
            print('SAMPLE', v, m, idx[v.lower()]['sec'], 's', flush=True)
            todo.pop(0)
    print('DONE', len(idx), 'samples;', 'missing:', todo, flush=True)


if __name__ == '__main__':
    main()
