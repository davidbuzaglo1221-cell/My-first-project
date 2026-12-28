"""A pretend appointment book. The rules live here, not in the prompt: a slot can only be booked after it was offered
and the customer has spoken since, so the agent cannot book on its own or double-book, whatever the model writes."""
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

FILE = Path(__file__).with_name("diary.json")
DAYS = ["שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת", "ראשון"]
HOURS = ["", "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר", "אחת עשרה", "שתים עשרה"]


def today() -> date:
    return datetime.now(ZoneInfo("Asia/Jerusalem")).date()


def spoken(t: str) -> str:
    h, m = map(int, t.split(":"))
    part = "בבוקר" if h < 12 else "בצהריים" if h < 16 else "אחר הצהריים" if h < 18 else "בערב"
    return f"{HOURS[(h - 1) % 12 + 1]}{' וחצי' if m == 30 else ''} {part}"


class Diary:
    def __init__(self, path: Path = FILE):
        self.path, self.turn, self.offered = path, 0, {}

    @classmethod
    def fresh(cls, path: Path = FILE) -> "Diary":
        """Tomorrow is full until 17:30, so the right answer to "after five" is 17:30."""
        taken = ["10:00", "10:30", "11:30", "12:00", "14:00", "15:30", "16:00", "16:30", "17:00", "18:30"]
        book = [{"date": str(today() + timedelta(days=1)), "time": t, "name": "תפוס"} for t in taken]
        path.write_text(json.dumps({"open": "10:00", "close": "19:30", "bookings": book}, ensure_ascii=False, indent=1) + "\n")
        return cls(path)

    def customer_spoke(self):
        self.turn += 1

    def _free(self, day: str) -> list[str]:
        d = json.loads(self.path.read_text())
        slots = [f"{h}:{m:02}" for h in range(10, 20) for m in (0, 30) if d["open"] <= f"{h}:{m:02}" < d["close"]]
        return [s for s in slots if s not in {b["time"] for b in d["bookings"] if b["date"] == day}]

    def check(self, day: str, after: str = "00:00") -> dict:
        try:
            wanted = date.fromisoformat(day)
            after = datetime.strptime(after or "00:00", "%H:%M").strftime("%H:%M")
        except (ValueError, TypeError):
            return {"error": "date must be YYYY-MM-DD and after must be HH:MM"}
        if wanted <= today():
            return {"error": "bookings are taken from tomorrow onward"}
        free = [] if wanted.weekday() == 5 else [s for s in self._free(day) if s >= after]
        if not free:
            return {"day": f"יום {DAYS[wanted.weekday()]}", "offer": None}
        # one slot, the earliest: given two, the model sometimes offered the later one
        self.offered.setdefault((day, free[0]), self.turn)
        return {"day": f"יום {DAYS[wanted.weekday()]}", "offer": {"time": free[0], "say": spoken(free[0])}}

    def book(self, day: str, time: str, name: str) -> dict:
        if (day, time) not in self.offered:
            return {"error": "this slot was not offered; call check_diary first"}
        if self.turn <= self.offered[(day, time)]:
            return {"error": "the customer has not confirmed yet; offer the slot and wait for the answer"}
        if not (name or "").strip():
            return {"error": "ask the customer for a name"}
        if time not in self._free(day):
            return {"error": "the slot was just taken; call check_diary again"}
        d = json.loads(self.path.read_text())
        d["bookings"].append({"date": day, "time": time, "name": name.strip()})
        self.path.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
        return {"booked": True, "say": spoken(time), "name": name.strip()}
