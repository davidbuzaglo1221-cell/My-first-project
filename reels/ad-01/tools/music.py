# Ad 01 "המסע שלי" — dark premium trap, 120 BPM (beat = 0.5 s = 15 frames @30fps), 21 s.
# Recorded-sample instruments (FluidR3 GM): piano, strings, taiko, drums; 808 with glide; editor SFX on the cuts.
import numpy as np, mido, subprocess, wave, os, json
from scipy.signal import butter, sosfilt
SR = 48000; BPM = 120; B = 60 / BPM; T = 21.0; N = int(SR * T); TPB = 480
os.makedirs('build', exist_ok=True)
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
def mk(name, events, program=None, ch=0, gain='0.8'):
    mid = mido.MidiFile(ticks_per_beat=TPB); tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM)))
    if program is not None: tr.append(mido.Message('program_change', program=program, channel=ch))
    ev = []
    for (beat, note, vel, dur) in events:
        t = int(round(beat * TPB)); ev.append((t, 1, note, vel)); ev.append((t + int(dur * TPB), 0, note, 0))
    ev.sort(key=lambda e: (e[0], e[1])); last = 0
    for t, on, note, vel in ev:
        tr.append(mido.Message('note_on' if on else 'note_off', note=note, velocity=vel, channel=ch, time=t - last)); last = t
    mid.save(f'build/{name}.mid')
    subprocess.run(['fluidsynth', '-ni', '-g', gain, '-r', str(SR), '-F', f'build/{name}.wav', SF, f'build/{name}.mid'], check=True, capture_output=True)
    with wave.open(f'build/{name}.wav') as w:
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).astype(float) / 32768
    out = np.zeros((N, 2)); n = min(N, len(a)); out[:n] = a[:n]; return out
DROP_END = 35.0   # beat 35 = 17.5 s: everything stops (silence beat), final hit at beat 37 (18.5 s)
# --- piano motif (dark minor, Am - F - C - G), sparse, every bar ---
chords = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
pn = []
for bar in range(0, 9):
    ch = chords[bar % 4]; b0 = bar * 4
    if b0 >= DROP_END: break
    for k, off in enumerate((0, 0.75, 1.5, 2.5, 3.0)):
        n = ch[k % 3] + 12; pn.append((b0 + off, n, 86 if k == 0 else 70, 0.6))
    pn.append((b0, ch[0], 80, 3.5))
pn.append((37, 45, 110, 6)); pn.append((37, 57, 100, 6)); pn.append((37, 64, 96, 6)); pn.append((37, 69, 90, 6))
piano = mk('piano', pn, program=0)
# --- strings pad under it ---
st = [(bar * 4, n, 60, 3.9) for bar in range(0, 9) if bar * 4 < DROP_END for n in chords[bar % 4]]
st += [(37, n, 70, 6) for n in (45, 52, 57)]
strings = mk('strings', st, program=48, gain='0.55')
# --- taiko hits on the big reveals ---
tk = [(0, 41, 127, 1), (37, 41, 127, 2), (16, 41, 110, 1), (24, 41, 110, 1)]
taiko = mk('taiko', tk, program=116)
# --- drums: halftime trap from beat 2, hats rolls ---
dr = [(0, 49, 100, 1.5)]
for b0 in np.arange(2, DROP_END - 0.01, 4):
    for k in (0, 1.75, 2.5): dr.append((b0 + k, 36, 124, 0.2))
    dr.append((b0 + 2, 38, 118, 0.2)); dr.append((b0 + 2, 39, 100, 0.2))
    for h in range(16):
        b = b0 + h * 0.25
        if b >= DROP_END: break
        if h in (12, 13) and int(b0) % 8 == 6:
            for t3 in range(3): dr.append((b + t3 * 0.0833, 42, 82, 0.05))
        else: dr.append((b, 42, 96 if h % 2 == 0 else 64, 0.05))
    dr.append((b0 + 3.5, 46, 76, 0.2))
dr.append((37, 49, 120, 3)); dr.append((37, 36, 127, 0.3))
drums = mk('drums', dr, ch=9, gain='0.85')
# --- 808 with glide ---
b808 = np.zeros((N, 2)); m2f = lambda m: 440 * 2 ** ((m - 69) / 12)
roots = [33, 29, 36, 31]
for bar in range(9):
    b0 = 2 + bar * 4
    for k, dur in ((0, 1.6), (1.75, 0.7), (2.5, 1.3)):
        if b0 + k >= DROP_END: continue
        t0 = (b0 + k) * B; n = int(dur * B * SR); t = np.arange(n) / SR
        f = m2f(roots[bar % 4] + 12) * (1 + 0.5 * np.exp(-t * 28))
        s = np.tanh(2.4 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 1.6) * 0.5
        j = int(t0 * SR); e = min(N, j + n); b808[j:e] += s[:e - j, None]
t = np.arange(int(2.5 * SR)) / SR
s = np.tanh(2.6 * np.sin(2 * np.pi * np.cumsum(m2f(33) * (1 + 0.9 * np.exp(-t * 22))) / SR)) * np.exp(-t * 1.2) * 0.65
j = int(37 * B * SR); b808[j:j + len(s)] += s[:, None]
# --- editor SFX: whooshes on cuts, taps on touches, riser into the stop ---
rng = np.random.default_rng(7)
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def whoosh(at, dur=0.32, up=True, g=0.5):
    n = int(dur * SR); x = rng.standard_normal(n); env = np.sin(np.linspace(0, np.pi, n)) ** 2
    out = np.zeros(n); steps = 8
    for i in range(steps):
        a, b2 = i * n // steps, (i + 1) * n // steps; fr = i / steps if up else 1 - i / steps
        lo = 300 + 2500 * fr; out[a:b2] = band(x[a:b2], lo, lo * 2.2)
    out = out * env * g; j = int(at * SR); e = min(N, j + n)
    pan = rng.uniform(-0.5, 0.5); fx[j:e, 0] += out[:e - j] * (1 - pan); fx[j:e, 1] += out[:e - j] * (1 + pan)
def tap(at, g=0.35):
    n = int(0.05 * SR); t = np.arange(n) / SR; s = np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 160) + band(rng.standard_normal(n), 3000, 8000) * np.exp(-t * 300) * 0.6
    j = int(at * SR); fx[j:j + n] += (s * g)[:, None]
def riser(a, b, g=0.35):
    n = int((b - a) * SR); x = band(rng.standard_normal(n), 800, 6000); env = np.linspace(0, 1, n) ** 2.2
    j = int(a * SR); fx[j:j + n] += (x * env * g)[:, None]
fx = np.zeros((N, 2))
cuts = json.load(open('src/cuts.json'))
for i, c in enumerate(cuts['whoosh']): whoosh(c - 0.16, up=i % 2 == 0)
for c in cuts['tap']: tap(c)
riser(15.5, 17.5)
mix = piano * 0.55 + strings * 0.5 + taiko * 0.9 + drums * 0.8 + b808 * 0.9 + fx
# silence beat before the final hit (17.5 - 18.5 s), reverb-ish tail at the end
mix[int(17.5 * SR):int(18.5 * SR)] *= np.linspace(1, 0, int(1.0 * SR))[:, None] ** 3
mix = np.tanh(mix * 1.1) * 0.9
raw = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open('build/mix.wav', 'w') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(raw.tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'build/mix.wav', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', '48000', 'public/music.wav'], check=True)
print('music ok')
