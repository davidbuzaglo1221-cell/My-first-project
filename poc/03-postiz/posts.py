"""posts.csv (Israel time) -> posts.json (ready bodies for the Postiz API) -> optional upload.
  python posts.py                    check the table and write posts.json; nothing leaves this computer
  python posts.py send               save the posts in Postiz as drafts: they are never published on their own
  python posts.py send --schedule    really schedule them for publishing
Upload needs POSTIZ_API_KEY and, unless Postiz runs here, POSTIZ_URL (the API root, without /public/v1)."""
import csv
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).parent
SETTINGS = {"instagram": {"post_type": "post"}, "instagram-standalone": {"post_type": "post"}, "facebook": {}, "threads": {}}
LIMIT = {"instagram": 2200, "instagram-standalone": 2200, "facebook": 63206, "threads": 500}


def load() -> list[dict]:
    rows = list(csv.DictReader((HERE / "posts.csv").open(encoding="utf-8-sig", newline="")))
    out = []
    for n, r in enumerate(rows, 2):
        when = datetime.strptime(f"{r['date']} {r['time']}", "%Y-%m-%d %H:%M").replace(tzinfo=ZoneInfo("Asia/Jerusalem"))
        text, ch = r["text"].strip(), r["channel"]
        if ch not in SETTINGS:
            sys.exit(f"שורה {n}: ערוץ לא מוכר: {ch}")
        if not text or len(text) > LIMIT[ch]:
            sys.exit(f"שורה {n}: הטקסט ריק או ארוך מדי")
        utc = when.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
        out.append({"type": "draft", "date": utc, "shortLink": False, "tags": [], "posts": [{
            "integration": {"id": f"CHANNEL_ID:{ch}"},
            "value": [{"content": text, "image": []}],
            "settings": {"__type": ch, **SETTINGS[ch]}}]})
    return out


def api(path: str, body=None):
    url = os.getenv("POSTIZ_URL", "http://localhost:4007/api").rstrip("/") + "/public/v1" + path
    req = urllib.request.Request(url, json.dumps(body).encode() if body else None,
                                 {"Authorization": os.environ["POSTIZ_API_KEY"], "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(req, timeout=30))
    except urllib.error.HTTPError as e:
        sys.exit(f"פוסטיז סירב ({e.code}): {e.read().decode()[:500]}")


def send(items: list[dict], schedule: bool):
    channels = {c["identifier"]: c["id"] for c in api("/integrations") if not c["disabled"]}
    for it in items:  # check everything before the first upload, so a problem never leaves half a week behind
        ch = it["posts"][0]["settings"]["__type"]
        if ch not in channels:
            sys.exit(f"אין בפוסטיז ערוץ מחובר מסוג {ch}")
        it["posts"][0]["integration"]["id"] = channels[ch]
        if schedule:
            if datetime.fromisoformat(it["date"]) <= datetime.now(timezone.utc):
                sys.exit(f"המועד {it['date']} כבר עבר")
            if ch.startswith("instagram"):
                sys.exit("אינסטגרם לא מפרסם פוסט בלי תמונה: מעלים כטיוטה ומוסיפים תמונה בפוסטיז")
            it["type"] = "schedule"
    for it in items:
        print("נשמר:", it["date"], api("/posts", it)[0]["postId"])


if __name__ == "__main__":
    week = load()
    (HERE / "posts.json").write_text(json.dumps(week, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(week)} פוסטים מוכנים")
    if "send" in sys.argv[1:]:
        send(week, "--schedule" in sys.argv)
