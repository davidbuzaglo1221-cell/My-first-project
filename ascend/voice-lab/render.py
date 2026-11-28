"""Render the book narration in a cloned voice (F5-TTS Hebrew v2), one shard of tracks per CI job.
Usage: python render.py <voice> <shard> <shards>. Writes out/<track>.mp3 + out/<track>.json ({d, s})."""
import json, os, subprocess, sys, time
import numpy as np, torch
from importlib.resources import files
from omegaconf import OmegaConf
from huggingface_hub import hf_hub_download
from f5_tts.model import DiT
from f5_tts.infer.utils_infer import load_model, load_vocoder, infer_process
from phonikud_onnx import Phonikud

VOICE, SHARD, SHARDS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('OUTDIR') or os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
DEVICE = os.environ.get('DEVICE', 'cpu')
SKIP = set(open(os.environ['SKIPFILE']).read().split()) if os.environ.get('SKIPFILE') else set()
SR = 24000; SENT_GAP, PARA_GAP = 0.22, 0.55
NFE = int(os.environ.get('NFE', '20'))
CHAIN = 'highpass=f=70,equalizer=f=3200:t=q:w=1.1:g=2.5,highshelf=f=7000:g=3,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=160:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=9'
REF_TEXT = 'שלום, אני דוד, וזה המסע שלי. כל הרגל גדול מתחיל בצעד קטן, כמעט מגוחך. שתי דקות ביום, עמוד אחד, נשימה אחת עמוקה.'

# chapter order: the first chapter of every book comes first, then the second chapters, and so on,
# so the earliest shards make every book start in the cloned voice. Shard k takes a contiguous slice.
books = json.load(open(os.path.join(HERE, 'books.json')))
order = []
for bi, bk in enumerate(books):
    for ci, tr in enumerate(bk['tracks']): order.append((ci, bi, tr))
order.sort(key=lambda x: (x[0], x[1]))
tracks = [x[2] for x in order]
per = -(-len(tracks) // SHARDS)
mine = [t for t in tracks[SHARD * per:(SHARD + 1) * per] if t['id'] not in SKIP]
size = lambda tr: sum(len(s) for p in tr['paras'] for s in p)
load = [sum(size(t) for t in mine)] * (SHARD + 1)
print(f'shard {SHARD}/{SHARDS}: {len(mine)} tracks, {load[SHARD]} chars', flush=True)

ckpt = hf_hub_download('Yzamari/f5tts-hebrew-v2', 'model.safetensors')
vocab = hf_hub_download('Yzamari/f5tts-hebrew-v2', 'vocab.txt')
pk = Phonikud(hf_hub_download('Phonikud/phonikud-onnx', 'phonikud-1.0.int8.onnx'))
allowed = set(open(vocab, encoding='utf-8').read().split('\n')) | {' '}
vocalize = lambda t: ''.join(c for c in pk.add_diacritics(t) if c in allowed)
cfg = OmegaConf.load(str(files('f5_tts').joinpath('configs/F5TTS_v1_Base.yaml')))
model = load_model(DiT, OmegaConf.to_container(cfg.model.arch), ckpt, mel_spec_type='vocos', vocab_file=vocab, use_ema=False, device=DEVICE)
voc = load_vocoder('vocos', device=DEVICE)
torch.set_num_threads(os.cpu_count()) if DEVICE == 'cpu' else None
ref = os.path.join(HERE, f'ref-{VOICE}.wav'); ref_text = vocalize(REF_TEXT)

def trim(w):
    idx = np.where(np.abs(w) > 0.004)[0]
    return w[max(0, idx[0] - 240): idx[-1] + 1200] if len(idx) else w

t_start = time.time()
for tr in mine:
    chunks, cur, segs = [], 0.0, []
    for para in tr['paras']:
        for si, text in enumerate(para):
            wav, sr, _ = infer_process(ref, ref_text, vocalize(text), model, voc, mel_spec_type='vocos', nfe_step=NFE, speed=1.0, device=DEVICE, show_info=lambda *a: None)
            w = trim(np.asarray(wav, np.float32)); segs.append(round(cur, 2)); chunks.append(w); cur += len(w) / SR
            gap = PARA_GAP if si == len(para) - 1 else SENT_GAP
            chunks.append(np.zeros(int(gap * SR), np.float32)); cur += gap
    raw = os.path.join(OUT, tr['id'] + '.f32'); np.concatenate(chunks).astype(np.float32).tofile(raw)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw, '-af', CHAIN, '-ar', str(SR), '-ac', '1', '-b:a', '40k', os.path.join(OUT, tr['id'] + '.mp3')], check=True)
    os.remove(raw)
    json.dump({'o': 0, 'd': round(cur, 2), 's': segs}, open(os.path.join(OUT, tr['id'] + '.json'), 'w'))
    print(tr['id'], f'{cur:.0f}s audio', f'{time.time() - t_start:.0f}s elapsed', flush=True)
print('SHARD DONE', flush=True)
