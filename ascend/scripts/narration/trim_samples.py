"""Cut each Gemini sample to exactly one reading of the passage (19.12.2026): some voices read the Hebrew director's
notes aloud first, others read the passage twice. Hebrew Whisper gives word times; the cut starts at the first
"ג'יימס קליר" and ends three words after the first "למינוס" ("...למינוס 1 בלי להימס"), the laugh in between kept.
Writes <dir>/cut/<name>.mp3 and cut.json (seconds kept)."""
import json, os, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../voice-lab', os.environ.get('SAMPLES', 'gemini-israeli'))
os.makedirs(f'{D}/cut', exist_ok=True)
m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8')
res = {}
for k in sorted(json.load(open(f'{D}/index.json'))):
    src = f'{D}/{k}.mp3'
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                                       capture_output=True).stdout, np.float32)
    segs, _ = m.transcribe(pcm, language='he', word_timestamps=True, beam_size=3)
    ws = [(re.sub(r'[^\wא-ת]', '', w.word), w.start, w.end) for s in segs for w in (s.words or [])]
    si = next((i for i, w in enumerate(ws) if 'קליר' in w[0]), None)
    if si is None:
        print(k, 'NO START'); continue
    si = max(0, si - 1) if 'יימס' in ws[max(0, si - 1)][0] or si > 0 else si
    mi = next((i for i in range(si, len(ws)) if ws[i][0].startswith('למינוס')), None)
    if mi is None or mi + 3 >= len(ws):
        print(k, 'NO END'); continue
    a, b = max(0, ws[si][1] - 0.25), ws[mi + 3][2] + 0.45
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{a:.2f}', '-i', src, '-t', f'{b - a:.2f}',  # seek before -i: fades count from the cut
                    '-af', f'afade=t=in:d=0.08,afade=t=out:st={b - a - 0.3:.2f}:d=0.3', '-c:a', 'libmp3lame', '-b:a', '96k',
                    f'{D}/cut/{k}.mp3'], check=True)
    res[k] = {'from': round(a, 2), 'to': round(b, 2), 'sec': round(b - a, 1), 'first': ws[si][0], 'last': ws[mi + 3][0]}
    print('CUT', k, res[k], flush=True)
json.dump(res, open(f'{D}/cut.json', 'w'), ensure_ascii=False, indent=1)
