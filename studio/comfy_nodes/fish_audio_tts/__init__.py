"""ComfyUI node: Fish Audio text-to-speech through the official REST API (POST /v1/tts).

Outputs a standard ComfyUI AUDIO ({"waveform": [B, C, T], "sample_rate": int}) that plugs into
CreateVideo(audio=...), SaveAudio, etc. Free model `s3-pro-free` by default; paid models are refused
unless allow_paid is switched on (David's approval required).

The API key is never stored in a workflow: it is read from FISH_API_KEY. In the cloud container the
proxy injects the real key into the Authorization header, so a placeholder is enough there.
"""
import io
import os
import wave

import numpy as np
import torch
import urllib.request
import json

API = "https://api.fish.audio/v1/tts"
FREE = "s3-pro-free"
PAID = ["s3-pro", "drama-3", "s2.1-pro"]


def _decode_wav(data: bytes):
    with wave.open(io.BytesIO(data)) as w:
        sr, ch, sw = w.getframerate(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(w.getnframes())
    if sw != 2:
        raise RuntimeError(f"unexpected sample width {sw}")
    a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    a = a.reshape(-1, ch).T  # [C, T]
    return torch.from_numpy(a.copy()).unsqueeze(0), sr  # [1, C, T]


class FishAudioTTS:
    CATEGORY = "audio/fish-audio"
    RETURN_TYPES = ("AUDIO",)
    FUNCTION = "speak"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "text": ("STRING", {"multiline": True, "default": "[warm, relaxed podcast host] Welcome back."}),
                "model": ([FREE] + PAID, {"default": FREE}),
                "speed": ("FLOAT", {"default": 1.0, "min": 0.5, "max": 2.0, "step": 0.01}),
                "sample_rate": ([44100, 48000, 24000], {"default": 44100}),
            },
            "optional": {
                "voice_id": ("STRING", {"default": ""}),
                "language": ("STRING", {"default": ""}),
                "allow_paid": ("BOOLEAN", {"default": False}),
            },
        }

    def speak(self, text, model, speed, sample_rate, voice_id="", language="", allow_paid=False):
        if model != FREE and not allow_paid:
            raise RuntimeError(f"{model} spends Fish Audio credit: switch allow_paid on only after approval")
        body = {"text": text, "format": "wav", "sample_rate": int(sample_rate), "normalize": True,
                "latency": "normal", "prosody": {"speed": float(speed)}}
        if voice_id.strip():
            body["reference_id"] = voice_id.strip()
        if language.strip():
            body["language"] = language.strip()
        key = os.environ.get("FISH_API_KEY", "proxy-injected")
        req = urllib.request.Request(API, data=json.dumps(body).encode(), method="POST", headers={
            "Authorization": f"Bearer {key}", "Content-Type": "application/json", "model": model})
        with urllib.request.urlopen(req, timeout=300) as r:
            data = r.read()
        wf, sr = _decode_wav(data)
        return ({"waveform": wf, "sample_rate": sr},)


NODE_CLASS_MAPPINGS = {"FishAudioTTS": FishAudioTTS}
NODE_DISPLAY_NAME_MAPPINGS = {"FishAudioTTS": "Fish Audio TTS (official API)"}
