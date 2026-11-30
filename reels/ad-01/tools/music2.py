# Ad 01, creator cut: youthful phonk (cowbell lead, distorted 808 with slides, funk kick, double-time hats), 120 BPM
# so cuts stay on the beat; real recorded SFX on every edit move (shutter, keyboard, swooshes, wind, zipper, thuds, taps);
# tape-stop into one beat of silence, boom on the logo.
import numpy as np, mido, subprocess, wave, os, soundfile as sf
from scipy.signal import butter, sosfilt
SR = 48000; BPM = 120; B = 60 / BPM; T = 21.0; N = int(SR * T); TPB = 480
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; os.makedirs('build', exist_ok=True)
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
DROP = 3.0          # beat 3 = 1.5 s: the beat drops on the first cut
STOP = 35.0         # beat 35 = 17.5 s: tape stop, one beat of silence
END = 37.0          # beat 37 = 18.5 s: logo boom
# --- cowbell lead (GM Agogo, the phonk bell), D minor riff, 2 bars ---
riff = [62, None, 62, 65, None, 62, 69, None, 67, None, 65, None, 64, 65, None, None,
        62, None, 62, 65, None, 62, 70, None, 69, None, 67, None, 65, 64, None, None]
bell = []
for start in np.arange(DROP, STOP, 8):
    for i, n in enumerate(riff):
        b = start + i * 0.25
        if n and b < STOP and not (start >= 27 and i >= 16): bell.append((b, n + 12, 118 if i % 4 == 0 else 96, 0.2))
cow = mk('bell', bell, program=113)
# --- drums: funk kick (tamborzão-ish), snare on 3, double-time hats with rolls ---
dr = []
for b0 in np.arange(DROP, STOP - 0.01, 4):
    for k in (0, 0.75, 1.5, 2.5, 3.25): dr.append((b0 + k, 36, 124, 0.15))
    dr.append((b0 + 1, 39, 112, 0.1)); dr.append((b0 + 3, 39, 118, 0.1)); dr.append((b0 + 3, 38, 100, 0.1))
    for h in range(32):
        b = b0 + h * 0.125
        if b >= STOP: break
        if int(b0) % 8 == 7 and h >= 24: dr.append((b, 42, 70 + (h - 24) * 6, 0.04))
        elif h % 2 == 0: dr.append((b, 42, 92 if h % 4 == 0 else 64, 0.04))
dr += [(END, 49, 124, 3), (END, 36, 127, 0.3)]
drums = mk('drums', dr, ch=9, gain='0.9')
# --- distorted 808 with slides ---
m2f = lambda m: 440 * 2 ** ((m - 69) / 12)
b808 = np.zeros((N, 2))
pat = [(0, 38, 0.7), (0.75, 38, 0.6), (1.5, 41, 0.9), (2.5, 38, 0.6), (3.25, 36, 0.6)]
for b0 in np.arange(DROP, STOP - 0.01, 4):
    for k, note, dur in pat:
        if b0 + k >= STOP: continue
        n = int(dur * B * SR); t = np.arange(n) / SR
        f = m2f(note) * (1 + 0.45 * np.exp(-t * 30))
        if k == 1.5: f = f * np.where(t > 0.2, 2 ** (-3 / 12), 1)  # slide down
        s = np.tanh(3.2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 2.2) * 0.5
        j = int((b0 + k) * B * SR); e = min(N, j + n); b808[j:e] += s[:e - j, None]
t = np.arange(int(2.4 * SR)) / SR
s = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(m2f(26) * (1 + 1.2 * np.exp(-t * 18))) / SR)) * np.exp(-t * 1.1) * 0.75
j = int(END * B * SR); b808[j:j + len(s)] += s[:, None]
music = cow * 0.5 + drums * 0.85 + b808 * 0.72
# tape stop: the last 0.45 s before the stop slows to nothing, then silence until the boom
a, z = int((STOP * B - 0.45) * SR), int(STOP * B * SR)
seg = music[a:z].copy(); n = len(seg); rate = np.linspace(1, 0.05, n); pos = np.cumsum(rate); pos = pos / pos[-1] * (n * 0.55)
music[a:z] = np.stack([np.interp(pos, np.arange(n), seg[:, c]) for c in (0, 1)], 1) * np.linspace(1, 0, n)[:, None] ** 0.6
music[z:int(END * B * SR)] = 0
# --- real SFX ---
fx = np.zeros((N, 2)); rng = np.random.default_rng(5)
def load(name):
    x, sr = sf.read(f'sfx/{name}.wav'); return x if x.ndim == 1 else x.mean(1)
def put(name, at, g=0.6, pan=0.0, rate=1.0, maxlen=None, fade=0.05):
    x = load(name)
    if rate != 1.0: x = np.interp(np.arange(0, len(x), rate), np.arange(len(x)), x)
    if maxlen: x = x[:int(maxlen * SR)]
    k = int(fade * SR); x[-k:] *= np.linspace(1, 0, k)
    x = x / (np.abs(x).max() + 1e-9) * g; j = int(at * SR); e = min(N, j + len(x))
    fx[j:e, 0] += x[:e - j] * (1 - pan); fx[j:e, 1] += x[:e - j] * (1 + pan)
sw = ['whoosh_269313', 'whoosh_269315', 'whoosh_269316', 'whoosh_269325', 'whoosh_269327', 'whoosh_269329', 'whoosh_395368']
put('camera_270875', 0.0, 0.75)                            # frame 1: shutter
put('typing_250390', 0.05, 0.42, maxlen=1.2, fade=0.2)      # the line types itself
put('tap_194648', 1.25, 0.5)                                # thumb on "כניסה"
put('whoosh_77936', 1.32, 0.6, pan=-0.3)                    # the phone whips away (into the drop)
put('thump_114184', 1.5, 0.7)
cuts = [3.0, 5.0, 7.0, 9.0, 11.0, 12.5, 13.33, 14.17, 15.0]
for i, c in enumerate(cuts): put(sw[i % len(sw)], c - 0.12, 0.62, pan=(0.35 if i % 2 else -0.35))
put('zip_63518', 1.55, 0.35)                                # home scrolls up
put('zip_63516', 3.05, 0.3, rate=1.3)                       # library races up
put('camera_270872', 5.0, 0.7); put('tap_194650', 5.33, 0.45)   # player punch + play
put('wind_432686', 9.0, 0.3, maxlen=1.8, fade=0.5)          # journey tilt
put('camera_270877', 11.0, 0.7)                             # streak
for c in (12.5, 13.33, 14.17): put('thump_114182', c, 0.6)  # body / money / mind
put('wind_371719', 15.0, 0.35, maxlen=2.5, fade=0.8)        # three phones drift
put('whoosh_389690', 17.2, 0.5)
put('thump_114184', END * B, 0.8); put('camera_270875', END * B + 0.02, 0.7)   # logo
put('typing_250390', END * B + 0.6, 0.3, maxlen=0.7, fade=0.15)               # the line under the name
put('tap_194648', 19.45, 0.4)                                                 # the button lands
mix = music + fx
mix = np.tanh(mix * 0.95) * 0.95
raw = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open('build/mix2.wav', 'w') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(raw.tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'build/mix2.wav', '-af', 'equalizer=f=60:t=q:w=1:g=3,loudnorm=I=-13:TP=-1:LRA=8', '-ar', '48000', 'public/music.wav'], check=True)
print('music2 ok')
