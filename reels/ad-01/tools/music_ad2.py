# Ad 02 "לילה אחד שמשנה הכל": the producer's track ("Emotional Hip Hop Beat" by Adi Rambo, CC BY 3.0) placed so its
# quiet piano carries the night and its drop lands on 06:00; its second drop lands on "מתחילים היום". Real SFX on top.
import numpy as np, subprocess, wave, soundfile as sf, os
SR = 48000; FPS = 30; T = 885 / FPS; N = int(T * SR)
os.makedirs('build', exist_ok=True)
DROP_SONG, DROP_VIDEO = 25.948, 272 / FPS
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'music/emotional-hiphop-adi-rambo.mp3', '-ar', str(SR), '-ac', '2', 'build/adi.wav'], check=True)
song, _ = sf.read('build/adi.wav')
s0 = int((DROP_SONG - DROP_VIDEO) * SR)
music = song[s0:s0 + N].copy()
if len(music) < N: music = np.vstack([music, np.zeros((N - len(music), 2))])
music[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None] ** 1.5
music[:int(0.6 * SR)] *= np.linspace(0.3, 1, int(0.6 * SR))[:, None]
fx = np.zeros((N, 2))
def load(name):
    x, sr = sf.read(f'sfx/{name}.wav'); return x if x.ndim == 1 else x.mean(1)
def put(name, at, g=0.5, pan=0.0, rate=1.0, maxlen=None, fade=0.05):
    x = load(name)
    if rate != 1.0: x = np.interp(np.arange(0, len(x), rate), np.arange(len(x)), x)
    if maxlen: x = x[:int(maxlen * SR)]
    k = int(fade * SR); x[-k:] *= np.linspace(1, 0, k)
    x = x / (np.abs(x).max() + 1e-9) * g; j = int(at * SR); e = min(N, j + len(x))
    fx[j:e, 0] += x[:e - j] * (1 - pan); fx[j:e, 1] += x[:e - j] * (1 + pan)
F = lambda fr: fr / FPS
# night: the status-line clock types, notifications ping, the thumb keeps scrolling
put('typing_250390', F(4), 0.18, maxlen=0.35, fade=0.1)
put('tap_194650', F(22), 0.32, rate=1.5); put('tap_194648', F(25), 0.22, rate=1.8)
put('tap_194650', F(62), 0.3, rate=1.5)
for t in (1.1, 1.7, 2.45, 3.0): put('zip_63518', t, 0.12, rate=1.6, maxlen=0.35)
for k in (0, 14, 28, 42): put('tap_194648', F(96 + k), 0.2, rate=0.8)   # the clock running away
put('whoosh_77937', F(178), 0.3)
put('tap_194648', F(180 + 78), 0.42)                                    # thumb on "כניסה"
# morning: 06:00 on the drop
put('camera_270875', DROP_VIDEO, 0.55); put('thump_114184', DROP_VIDEO, 0.35)
sw = ['whoosh_269313', 'whoosh_269316', 'whoosh_269325', 'whoosh_395368', 'whoosh_269329']
for i, fr in enumerate((345, 418, 491, 564, 637)): put(sw[i], F(fr) - 0.12, 0.38, pan=(0.3 if i % 2 else -0.3))
put('thump_114182', F(418) + 0.05, 0.3)                                 # the gym
put('zip_63516', F(491) + 0.2, 0.22, rate=1.2)                          # tasks scroll
put('camera_270872', F(637), 0.45)                                       # the streak
put('wind_371719', F(693), 0.3, maxlen=3.4, fade=1.0)                   # the rooftop
put('whoosh_389690', F(788), 0.3)
put('camera_270877', F(793), 0.4)                                        # the logo
put('tap_194648', F(851), 0.4)                                           # the button lands on the second drop
mix = music * 0.92 + fx
mix = np.tanh(mix * 0.95) * 0.95
raw = (np.clip(mix, -1, 1) * 32767).astype('<i2')
with wave.open('build/ad2.wav', 'w') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(raw.tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'build/ad2.wav', '-af', 'loudnorm=I=-14:TP=-1:LRA=10', '-ar', '48000', 'public/music2.wav'], check=True)
print('ad2 sound ok')
