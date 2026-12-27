"""POC 2: browser-use fills a form in a visible (non-headless) Chromium, using the free local model."""
import json
import os
import sys
import threading
from pathlib import Path

os.environ.setdefault("ANONYMIZED_TELEMETRY", "false")
os.environ.setdefault("BROWSER_USE_NO_UPDATE_CHECK", "1")

from browser_use import Agent, Browser, ChatOpenAI

from form_site import serve

HERE = Path(__file__).parent
EXPECTED = {"name": "ישראל ישראלי", "service": "תספורת וזקן", "message": "אשמח לתור ביום חמישי אחר הצהריים"}
TASK = f"""Open http://127.0.0.1:8899/ and fill in the Hebrew form:
- שם מלא: {EXPECTED['name']}
- שירות: {EXPECTED['service']}
- הודעה: {EXPECTED['message']}
Submit it once, then report in Hebrew, in one or two sentences, what the page showed, including the confirmation number."""

(HERE / "submission.json").unlink(missing_ok=True)
threading.Thread(target=serve().serve_forever, daemon=True).start()

browser = Browser(
    "chromium",
    headless=False,
    executable_path=os.environ.get("CHROME_PATH") or None,
    allowed_domains=["127.0.0.1"],
)
llm = ChatOpenAI(
    "gemma-4",
    api_key="local",
    base_url=os.environ.get("POC_LOCAL_URL", "http://127.0.0.1:8080/v1"),
    temperature=0.2,
)
result = Agent(
    TASK, llm, browser=browser, mode="ultrafast", use_vision=False, judge=False, workspace=HERE / "workspace"
).run_sync(max_steps=15, timeout=1500)

saved = HERE / "submission.json"
actual = json.loads(saved.read_text(encoding="utf-8")) if saved.exists() else None
print("הסוכן דיווח:", result.final_result() or f"לא סיים: {result.status}")
print("השרת קיבל:", json.dumps(actual, ensure_ascii=False))
sys.exit(0 if actual == EXPECTED else "הטופס לא נשלח כמו שביקשנו")
