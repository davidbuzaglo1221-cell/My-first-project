"""Phone call in text: a scripted customer talks to the agent through a real Pipecat pipeline.
  python simulate.py          the test: "is there a slot tomorrow after five?" -> 17:30 -> booked
  python simulate.py --chat   you are the customer"""
import asyncio
import json
import sys
import time
from datetime import timedelta
from pathlib import Path

from loguru import logger
from pipecat.frames.frames import EndFrame, ErrorFrame, LLMMessagesAppendFrame
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.processors.aggregators.llm_response_universal import LLMContextAggregatorPair
from pipecat.workers.runner import WorkerRunner

from agent import brain, context
from diary import FILE, Diary, today

CUSTOMER = ["היי, יש תור למחר אחרי חמש?", "מעולה, מתאים לי. תרשום אותי על שם יוסי.", "תודה רבה, להתראות."]
CHAT = "--chat" in sys.argv
logger.remove()
logger.add(sys.stderr, level="WARNING")
lines: list[str] = []


def say(who, text, data=None):
    line = f"{who}: {text}" + (f" ← {json.dumps(data, ensure_ascii=False)}" if data is not None else "")
    lines.append(line)
    print(line, flush=True)


async def main() -> int:
    diary = Diary.fresh()
    ctx = context(diary, say)
    pair = LLMContextAggregatorPair(ctx)
    worker = PipelineWorker(Pipeline([pair.user(), brain(), pair.assistant()]), idle_timeout_secs=None)
    broken = []

    @worker.event_handler("on_pipeline_error")
    async def on_error(_, frame: ErrorFrame):
        broken.append(frame.error)

    async def reply(limit=240) -> str:
        """The answer is ready when the last message is plain assistant text, not a tool call or its result."""
        end = time.time() + limit
        while time.time() < end and not broken:
            m = ctx.get_messages()[-1]
            if m.get("role") == "assistant" and m.get("content") and not m.get("tool_calls"):
                return m["content"] if isinstance(m["content"], str) else m["content"][0]["text"]
            await asyncio.sleep(0.1)
        raise RuntimeError(broken[0] if broken else "no answer in time")

    async def call():
        script = iter(CUSTOMER)
        try:
            while True:
                text = await asyncio.to_thread(input, "אתה: ") if CHAT else next(script, "")
                if not text.strip():
                    break
                if not CHAT:
                    say("לקוח", text)
                t = time.time()
                diary.customer_spoke()
                await worker.queue_frame(LLMMessagesAppendFrame([{"role": "user", "content": text}], run_llm=True))
                await asyncio.sleep(0.5)
                say("סוכן", await reply())
                print(f"   ({time.time() - t:.0f} שניות)", flush=True)
        except (RuntimeError, EOFError) as e:
            broken.append(str(e))
        await worker.queue_frame(EndFrame())

    runner = WorkerRunner()
    await runner.add_workers(worker)
    task = asyncio.create_task(call())
    await runner.run()
    await task

    if CHAT:
        return 0
    new = [b for b in json.loads(FILE.read_text())["bookings"] if b["name"] != "תפוס"]
    want = [{"date": str(today() + timedelta(days=1)), "time": "17:30", "name": "יוסי"}]
    ok = new == want and not broken
    say("בדיקה", f"{'עבר' if ok else 'נכשל'}. ביומן נרשם", new)
    if broken:
        print("תקלה:", broken[0])
    Path(__file__).with_name("transcript.txt").write_text("\n".join(lines) + "\n")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
