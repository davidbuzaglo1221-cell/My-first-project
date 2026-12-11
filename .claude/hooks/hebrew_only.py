#!/usr/bin/env python3
"""Stop hook: block a reply to David that contains Latin letters outside code.

David reads only Hebrew. If the last assistant message has a-z letters outside
`inline code`, ``` blocks and URLs, stop is blocked and Claude must rewrite it.
"""
import json, re, sys

data = json.load(sys.stdin)
if data.get("stop_hook_active"):
    sys.exit(0)  # already rewrote once; never loop

text = data.get("last_assistant_message") or ""
if not text:
    try:
        last = ""
        with open(data["transcript_path"], encoding="utf-8") as f:
            for line in f:
                try:
                    e = json.loads(line)
                except Exception:
                    continue
                if e.get("type") == "user" and isinstance(e.get("message", {}).get("content"), str):
                    last = ""
                if e.get("type") == "assistant":
                    for c in e.get("message", {}).get("content", []):
                        if c.get("type") == "text":
                            last += c["text"] + "\n"
        text = last
    except Exception:
        sys.exit(0)

clean = re.sub(r"```.*?```", " ", text, flags=re.S)
clean = re.sub(r"`[^`]*`", " ", clean)
clean = re.sub(r"https?://\S+", " ", clean)
words = re.findall(r"[A-Za-z]{2,}", clean)
if words:
    print(json.dumps({
        "decision": "block",
        "reason": "ההודעה האחרונה לדוד מכילה מילים באותיות לועזיות: "
        + ", ".join(sorted(set(words))[:15])
        + ". דוד קורא רק עברית. כתוב את כל ההודעה מחדש בעברית בלבד, בלי אף אות לועזית (גם לא שמות של שירותים או כפתורים).",
    }, ensure_ascii=False))
sys.exit(0)
