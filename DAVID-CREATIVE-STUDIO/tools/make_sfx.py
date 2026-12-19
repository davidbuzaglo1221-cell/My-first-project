"""Original sound-design layers for David's studio (whooshes, impacts, risers, bass, ambience, transitions).

Physically-inspired synthesis (filtered noise with moving resonance, Doppler sweeps, sub drops with
room reverb). These are LAYERS that sit under recorded sounds and real music — not stand-alone "beeps".
All output is original work of the studio: free for any commercial use, no credit needed.

Run:  python3 make_sfx.py <out_dir>      (48 kHz stereo WAV, peak -1 dBFS)
"""
import sys, os, json
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
rng = np.random.default_rng(1221)


def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def norm(x, peak_db=-1.0):
    m = np.max(np.abs(x)) or 1.0
    return x / m * (10 ** (peak_db / 20))


def fade(x, a=0.005, b=0.02):
    n = len(x); ai = int(a * SR); bi = int(b * SR)
    env = np.ones(n)
    if ai: env[:ai] = np.linspace(0, 1, ai)
    if bi: env[-bi:] = np.linspace(1, 0, bi)
    return x * env if x.ndim == 1 else x * env[:, None]


def room(x, size=1.2, wet=0.25, damp=6000):
    """Synthetic room impulse: decaying filtered noise (convolution reverb)."""
    n = int(size * SR)
    ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 7, n))
    b, a = signal.butter(2, damp / (SR / 2), "low")
    ir = signal.lfilter(b, a, ir); ir /= np.sqrt(np.sum(ir ** 2))
    wetsig = signal.fftconvolve(x, ir)[: len(x)]
    return (1 - wet) * x + wet * wetsig


def moving_bandpass(noise, f_start, f_end, q=2.0, steps=200):
    """Band-pass with a center frequency that glides (the 'air moving past' quality of a whoosh)."""
    out = np.zeros_like(noise)
    seg = len(noise) // steps
    zi = None
    freqs = np.geomspace(f_start, f_end, steps)
    for i, f in enumerate(freqs):
        bw = f / q
        lo = max(20, f - bw / 2) / (SR / 2); hi = min(SR / 2 - 100, f + bw / 2) / (SR / 2)
        b, a = signal.butter(2, [lo, hi], "band")
        s = slice(i * seg, (i + 1) * seg if i < steps - 1 else len(noise))
        if zi is None or len(zi) != max(len(a), len(b)) - 1:
            zi = signal.lfilter_zi(b, a) * 0
        out[s], zi = signal.lfilter(b, a, noise[s], zi=zi)
    return out


def stereo_pan(x, start=-0.8, end=0.8):
    p = np.linspace(start, end, len(x))
    l = np.cos((p + 1) * np.pi / 4); r = np.sin((p + 1) * np.pi / 4)
    return np.stack([x * l, x * r], axis=1)


def whoosh(dur=0.9, f0=300, f1=3500, peak_at=0.55, q=1.6):
    t = t_axis(dur)
    n = rng.standard_normal(len(t))
    body = moving_bandpass(n, f0, f1, q)
    air = moving_bandpass(rng.standard_normal(len(t)), f0 * 3, min(f1 * 3, 16000), q * 1.5) * 0.35
    env = np.exp(-((t / dur - peak_at) ** 2) / 0.045)
    x = (body + air) * env
    return stereo_pan(room(norm(x), 0.6, 0.15), -0.9, 0.9)


def impact(dur=2.2, f_hi=70, f_lo=32, tail=1.0):
    t = t_axis(dur)
    f = f_lo + (f_hi - f_lo) * np.exp(-t * 9)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (3.2 / tail))
    click = rng.standard_normal(len(t)) * np.exp(-t * 90)
    b, a = signal.butter(2, 2500 / (SR / 2), "low"); click = signal.lfilter(b, a, click)
    body = rng.standard_normal(len(t)) * np.exp(-t * 14)
    b, a = signal.butter(2, [80 / (SR / 2), 600 / (SR / 2)], "band"); body = signal.lfilter(b, a, body)
    x = sub * 1.0 + click * 0.6 + body * 0.9
    x = np.tanh(x * 1.6)  # tape-like saturation = weight
    x = room(x, 2.0, 0.3, 3500)
    return np.stack([x, x], axis=1)


def riser(dur=3.0, f0=180, f1=2400):
    t = t_axis(dur)
    n = moving_bandpass(rng.standard_normal(len(t)), 400, 9000, 1.2)
    f = np.geomspace(f0, f1, len(t))
    tone = sum(np.sin(2 * np.pi * np.cumsum(f * k * (1 + 0.003 * d)) / SR) / k
               for k in (1, 2, 3) for d in (-1, 0, 1))
    env = (t / dur) ** 2.2
    x = (n * 0.8 + tone * 0.25) * env
    x = room(norm(x), 1.5, 0.3)
    l = x; r = np.roll(x, int(0.011 * SR))
    st = np.stack([l, r], axis=1)
    st[-int(0.01 * SR):] *= np.linspace(1, 0, int(0.01 * SR))[:, None]
    return st


def sub_drop(dur=2.5, f0=110, f1=28):
    t = t_axis(dur)
    f = np.geomspace(f0, f1, len(t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    x = np.tanh(x * 2.2)
    return np.stack([x, x], axis=1)


def reverse_swell(dur=1.6):
    t = t_axis(dur)
    n = rng.standard_normal(len(t))
    b, a = signal.butter(2, 3000 / (SR / 2), "high"); n = signal.lfilter(b, a, n)
    x = n * np.exp(-t * 4)
    x = room(x, 1.8, 0.5)[::-1]
    return stereo_pan(x, 0.4, -0.4)


def tape_stop(dur=0.8, f0=220):
    t = t_axis(dur)
    f = f0 * (1 - t / dur) ** 1.8 + 5
    x = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * (1 - t / dur)
    b, a = signal.butter(2, 1800 / (SR / 2), "low"); x = signal.lfilter(b, a, x)
    return np.stack([x, x], axis=1)


def glitch_hit(dur=0.35):
    t = t_axis(dur)
    x = np.zeros(len(t))
    for _ in range(9):
        s = rng.integers(0, len(t) - 2000); l = rng.integers(300, 2000)
        x[s:s + l] += np.sign(np.sin(2 * np.pi * rng.uniform(200, 1800) * t[:l])) * rng.uniform(0.3, 1)
    x *= np.exp(-t * 6)
    return stereo_pan(x, -0.5, 0.5)


def ambience(dur=20.0, kind="dark-room"):
    t = t_axis(dur)
    brown = np.cumsum(rng.standard_normal(len(t))); brown -= signal.savgol_filter(brown, 48001, 1)
    lp = {"dark-room": 900, "night-street": 2200, "studio-air": 5000}[kind]
    b, a = signal.butter(2, lp / (SR / 2), "low"); x = signal.lfilter(b, a, brown)
    x *= 1 + 0.25 * np.sin(2 * np.pi * 0.07 * t)
    if kind == "night-street":  # distant passing traffic swells
        for c in (3.0, 9.5, 15.0):
            x += moving_bandpass(rng.standard_normal(len(t)), 150, 900, 1.5) * np.exp(-((t - c) ** 2) / 2.0) * 0.6
    l = x; r = np.roll(x, 900)  # decorrelated by delay → width
    st = np.stack([l, r], axis=1)
    n = int(1.5 * SR); st[:n] *= np.linspace(0, 1, n)[:, None]; st[-n:] *= np.linspace(1, 0, n)[:, None]
    return st


def main(out):
    plan = {
        "whooshes/whoosh-fast-01": lambda: whoosh(0.45, 400, 5000, 0.6),
        "whooshes/whoosh-fast-02": lambda: whoosh(0.55, 250, 4200, 0.5, 2.2),
        "whooshes/whoosh-med-01": lambda: whoosh(0.9, 200, 3000, 0.55),
        "whooshes/whoosh-deep-01": lambda: whoosh(1.2, 90, 1400, 0.6, 1.2),
        "impacts/impact-heavy-01": lambda: impact(2.4, 75, 30, 1.2),
        "impacts/impact-punch-01": lambda: impact(1.2, 110, 45, 0.5),
        "impacts/impact-cinematic-01": lambda: impact(3.0, 60, 26, 1.6),
        "risers/riser-3s-01": lambda: riser(3.0),
        "risers/riser-1s-01": lambda: riser(1.2, 260, 3000),
        "risers/riser-5s-01": lambda: riser(5.0, 120, 2000),
        "bass/sub-drop-01": lambda: sub_drop(2.5),
        "bass/sub-drop-short-01": lambda: sub_drop(1.2, 140, 35),
        "transitions/reverse-swell-01": lambda: reverse_swell(1.6),
        "transitions/tape-stop-01": lambda: tape_stop(0.8),
        "transitions/glitch-hit-01": lambda: glitch_hit(0.35),
        "ambience/dark-room-20s": lambda: ambience(20, "dark-room"),
        "ambience/night-street-20s": lambda: ambience(20, "night-street"),
        "ambience/studio-air-20s": lambda: ambience(20, "studio-air"),
    }
    index = []
    for name, fn in plan.items():
        x = fn()
        peak = -1.0 if not name.startswith("ambience") else -14.0
        x = fade(norm(x, peak))
        path = os.path.join(out, name + ".wav")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        wavfile.write(path, SR, (x * 32767).astype(np.int16))
        index.append({"file": name + ".wav", "seconds": round(len(x) / SR, 2), "license": "original — studio-owned, free for commercial use"})
        print("ok", name)
    with open(os.path.join(out, "INDEX.json"), "w") as f:
        json.dump(index, f, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "SOUND-LIBRARY")
