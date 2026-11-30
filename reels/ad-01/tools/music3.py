# Ad 01, creator cut v3: the producer's track "KILLA KRUSHER!" by hary_ (CC BY 4.0) cut to the edit, real recorded SFX on every move.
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
DROP = 3.0; STOP = 35.0; END = 37.0
# The producer's track: "KILLA KRUSHER!" by hary_ (CC BY 4.0). Tempo-matched 117.5 -> 120 BPM so every cut lands on its beat;
# its first drop lands on the first cut (1.5 s), its second drop on the logo (18.5 s).
R = 0.5108 / 0.5
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'music/killa-krusher-hary.mp3', '-af', f'atempo={R:.4f}', '-ar', str(SR), '-ac', '2', 'build/song.wav'], check=True)
song, _ = sf.read('build/song.wav')
def take(a, d): i = int(a * SR); return song[i:i + int(d * SR)]
music = np.zeros((N, 2))
A = take(15.6 / R - 1.5, 17.5); music[:len(A)] = A
Bseg = take(67.62 / R, T - END * B); j = int(END * B * SR); music[j:j + len(Bseg)] = Bseg
music[j + len(Bseg) - int(0.7 * SR):j + len(Bseg)] *= np.linspace(1, 0, int(0.7 * SR))[:, None]
music *= 0.9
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
for i, c in enumerate(cuts): put(sw[i % len(sw)], c - 0.12, 0.5, pan=(0.35 if i % 2 else -0.35))
put('zip_63518', 1.55, 0.35)                                # home scrolls up
put('zip_63516', 3.05, 0.3, rate=1.3)                       # library races up
put('camera_270872', 5.0, 0.7); put('tap_194650', 5.33, 0.45)   # player punch + play
put('wind_432686', 9.0, 0.3, maxlen=1.8, fade=0.5)          # journey tilt
put('camera_270877', 11.0, 0.7)                             # streak
for c in (12.5, 13.33, 14.17): put('thump_114182', c, 0.35)  # body / money / mind
put('wind_371719', 15.0, 0.35, maxlen=2.5, fade=0.8)        # three phones drift
put('whoosh_389690', 17.2, 0.5)
put('thump_114184', END * B, 0.5); put('camera_270875', END * B + 0.02, 0.7)   # logo
put('typing_250390', END * B + 0.6, 0.3, maxlen=0.7, fade=0.15)               # the line under the name
put('tap_194648', 19.45, 0.4)                                                 # the button lands
mix = music + fx
mix = np.tanh(mix * 0.9) * 0.95
raw = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open('build/mix2.wav', 'w') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(raw.tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'build/mix2.wav', '-af', 'equalizer=f=60:t=q:w=1:g=3,loudnorm=I=-13:TP=-1:LRA=8', '-ar', '48000', 'public/music.wav'], check=True)
print('music3 ok')
