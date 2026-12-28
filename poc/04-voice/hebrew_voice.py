"""Free local Hebrew voice for Pipecat: BlueTTS (MIT code, voices CC BY 4.0). The voice reads vocalized text, captions stay plain.
  python hebrew_voice.py out.wav "טקסט" [voice]    records one line
Words missing from nikud.txt are pronounced by the engine's own guess and collected in `guessed`, so they can be added."""
import asyncio
import os
import re
from pathlib import Path

import numpy as np
from pipecat.frames.frames import TTSAudioRawFrame
from pipecat.services.settings import TTSSettings
from pipecat.services.tts_service import TTSService

BUNDLE = os.getenv("POC_BLUE", str(Path(__file__).parent / "models/bluev3_onnx"))
MARKS = re.compile(r"[\u0591-\u05c7]")
WORD = re.compile(r"[\u0591-\u05c7א-ת'׳]+")
LEXICON = {MARKS.sub("", w): w for w in Path(__file__).with_name("nikud.txt").read_text(encoding="utf-8").split()}


def vocalize(text: str, guessed: set[str]) -> str:
    def one(m):
        w = m.group()
        if MARKS.search(w) or w in LEXICON:
            return LEXICON.get(w, w)
        guessed.add(w)
        return w
    return WORD.sub(one, text).replace("׳", "'")


class HebrewVoice(TTSService):
    def __init__(self, voice="jonathan", **kwargs):
        super().__init__(push_start_frame=True, push_stop_frames=True,
                         settings=TTSSettings(model="bluev3", voice=voice, language="he"), **kwargs)
        import blue_onnx
        self._engine = blue_onnx.BlueTTS(onnx_dir=f"{BUNDLE}/onnx", style_json=f"{BUNDLE}/voices/{voice}.json")
        self.guessed: set[str] = set()

    def speak(self, text: str) -> tuple[bytes, int]:
        wav, rate = self._engine.synthesize(vocalize(text, self.guessed), lang="he", speed=1.05)
        return (np.clip(np.asarray(wav).reshape(-1), -1, 1) * 32767).astype(np.int16).tobytes(), rate

    async def run_tts(self, text: str, context_id: str):
        pcm, rate = await asyncio.to_thread(self.speak, text)
        step = rate // 10 * 2
        for i in range(0, len(pcm), step):
            yield TTSAudioRawFrame(pcm[i:i + step], rate, 1, context_id=context_id)


if __name__ == "__main__":
    import sys
    import wave
    v = HebrewVoice(*sys.argv[3:4])
    pcm, rate = v.speak(sys.argv[2])
    with wave.open(sys.argv[1], "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(rate), w.writeframes(pcm)
    print("בלי ניקוד במילון:", " ".join(v.guessed) or "אין")
