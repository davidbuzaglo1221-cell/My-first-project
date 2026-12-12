"""Shared by pron_scan.py and pron_verify.py: the live voice settings, recording with word times, and the word distance."""
import asyncio, os, subprocess
import numpy as np, librosa, edge_tts

NAMES = {'hila': 'he-IL-HilaNeural', 'avri': 'he-IL-AvriNeural'}
RATE = os.environ.get('RATE', '+13%')  # the live settings (render_edge.py)
PITCH = {'avri': '-1Hz', 'hila': '+0Hz'}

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

