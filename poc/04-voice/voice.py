"""Voice template: microphone -> Hebrew speech recognition -> brain (free local model, or Claude) -> Hebrew voice -> speaker.
  python voice.py          a real conversation, on a computer with a microphone (needs pipecat-ai[local])
  python voice.py --file   the same pipeline without a microphone: a recorded customer calls; the call is saved to call.wav"""
import asyncio
import json
import os
import sys
import time
import wave
from datetime import timedelta
from pathlib import Path

import numpy as np
from loguru import logger
from pipecat.audio.utils import create_file_resampler
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.audio.vad.vad_analyzer import VADParams
from pipecat.frames.frames import EndFrame, InputAudioRawFrame, OutputAudioRawFrame
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.processors.aggregators.llm_response_universal import LLMContextAggregatorPair, LLMUserAggregatorParams
from pipecat.services.whisper.stt import WhisperSTTService
from pipecat.transcriptions.language import Language
from pipecat.transports.base_input import BaseInputTransport
from pipecat.transports.base_output import BaseOutputTransport
from pipecat.transports.base_transport import TransportParams
from pipecat.workers.runner import WorkerRunner

from agent import brain, context
from diary import FILE, Diary, today
from hebrew_voice import HebrewVoice

HERE = Path(__file__).parent
STT_MODEL = os.getenv("POC_STT", str(HERE / "models/ivrit-turbo"))
CUSTOMER = ["customer-1.wav", "customer-2.wav"]  # recorded ahead (hebrew_voice.py), so only one voice engine is in memory
logger.remove()
logger.add(sys.stderr, level="WARNING")


class FileIn(BaseInputTransport):
    async def start(self, frame):
        await super().start(frame)
        await self.set_transport_ready(frame)

    async def play(self, pcm: bytes):
        """Feed 16 kHz audio at the speed of speech, as a phone line would."""
        for i in range(0, len(pcm), 640):
            await self.push_audio_frame(InputAudioRawFrame(pcm[i:i + 640].ljust(640, b"\0"), 16000, 1))
            await asyncio.sleep(0.02)


class FileOut(BaseOutputTransport):
    heard = b""
    last = 0.0

    async def start(self, frame):
        await super().start(frame)
        await self.set_transport_ready(frame)

    async def write_frame(self, frame) -> bool:
        if isinstance(frame, OutputAudioRawFrame):
            self.heard += frame.audio
            self.last = time.time()
        return True


def pipeline(source, sink, diary: Diary, log=print):
    ctx = context(diary, lambda who, text, data: log(f"{who}: {text} ← {json.dumps(data, ensure_ascii=False)}"))
    pair = LLMContextAggregatorPair(ctx, user_params=LLMUserAggregatorParams(
        vad_analyzer=SileroVADAnalyzer(params=VADParams(stop_secs=0.5)), user_turn_stop_timeout=30))
    ear = WhisperSTTService(device="cpu", compute_type="int8", ttfs_p99_latency=8,
                            settings=WhisperSTTService.Settings(model=STT_MODEL, language=Language.HE))
    voice = HebrewVoice()

    @pair.user().event_handler("on_user_turn_stopped")
    async def heard(_, strategy, message):
        diary.customer_spoke()
        log(f"לקוח: {message.content}")

    @pair.assistant().event_handler("on_assistant_turn_stopped")
    async def said(_, message):
        if message.content:
            log(f"סוכן: {message.content}")

    return Pipeline([source, ear, pair.user(), brain(), voice, sink, pair.assistant()]), ctx, voice


async def live():
    from pipecat.transports.local.audio import LocalAudioTransport, LocalAudioTransportParams
    t = LocalAudioTransport(LocalAudioTransportParams(audio_in_enabled=True, audio_out_enabled=True))
    pipe, _, _ = pipeline(t.input(), t.output(), Diary.fresh())
    runner = WorkerRunner()
    await runner.add_workers(PipelineWorker(pipe))
    print("אפשר לדבר. לעצירה: Ctrl+C")
    await runner.run()


async def from_file() -> int:
    source = FileIn(TransportParams(audio_in_enabled=True, audio_in_sample_rate=16000))
    sink = FileOut(TransportParams(audio_out_enabled=True, audio_out_sample_rate=24000, audio_out_auto_silence=False,
                                   audio_out_end_silence_secs=0))
    pipe, ctx, voice = pipeline(source, sink, Diary.fresh(), lambda s: print(s, flush=True))
    worker = PipelineWorker(pipe, idle_timeout_secs=None)
    broken, call, gap = [], b"", np.zeros(12000, np.int16).tobytes()

    @worker.event_handler("on_pipeline_error")
    async def on_error(_, frame):
        broken.append(frame.error)

    clips = []
    for name in CUSTOMER:
        with wave.open(str(HERE / name)) as w:
            pcm, rate = w.readframes(w.getnframes()), w.getframerate()
        clips.append([await create_file_resampler().resample(pcm, rate, r) for r in (16000, 24000)])

    async def talk():
        nonlocal call
        await asyncio.sleep(1)
        for low, high in clips:
            sink.heard, sink.last, t = b"", 0.0, time.time()
            await source.play(bytes(16000))  # half a second of open line, then speech
            await source.play(low)
            spoke = time.time()
            quiet = asyncio.create_task(source.play(bytes(32000 * 240)))  # the open line after the customer stops
            first = None
            while time.time() - t < 200 and not broken:
                await asyncio.sleep(0.2)
                first = first or (sink.last or None)
                m = (ctx.get_messages() or [{}])[-1]
                if sink.last and time.time() - sink.last > 2.5 and m.get("role") == "assistant" and not m.get("tool_calls"):
                    break
            else:
                broken.append(broken[0] if broken else "no spoken answer in time")
            quiet.cancel()
            call += high + gap + sink.heard + gap
            if broken:
                break
            print(f"   (התשובה התחילה אחרי {first - spoke:.0f} שניות)", flush=True)
        await worker.queue_frame(EndFrame())

    async def guarded():
        try:
            await talk()
        except Exception as e:  # a bug in this script must end the call, not leave the line open forever
            broken.append(repr(e))
            await worker.queue_frame(EndFrame())

    runner = WorkerRunner()
    await runner.add_workers(worker)
    task = asyncio.create_task(guarded())
    await runner.run()
    await task
    with wave.open(str(HERE / "call.wav"), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(24000), w.writeframes(call)
    new = [b for b in json.loads(FILE.read_text())["bookings"] if b["name"] != "תפוס"]
    ok = not broken and new == [{"date": str(today() + timedelta(days=1)), "time": "17:30", "name": "יוסי"}]
    print(f"בדיקה: {'עבר' if ok else 'נכשל'}. ביומן נרשם {json.dumps(new, ensure_ascii=False)}")
    print("מילים בלי ניקוד במילון:", " ".join(sorted(voice.guessed)) or "אין")
    if broken:
        print("תקלה:", broken[0])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(from_file() if "--file" in sys.argv else live()))
