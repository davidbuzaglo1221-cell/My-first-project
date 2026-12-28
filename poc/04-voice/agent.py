"""The receptionist: one brain and one diary, shared by the text simulation and the voice template."""
import os
from datetime import timedelta

from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.services.llm_service import FunctionCallParams

from diary import DAYS, Diary, today

PROMPT = """אתה עונה לטלפון ומתאם תורים לספר. היום יום {day}, {date}. מחר: {tomorrow}.
דבר עברית טבעית, חמה וקצרה: משפט אחד או שניים בכל תשובה, בלי רשימות ובלי סימנים מיוחדים, כי התשובה מוקראת בקול.
איך עובדים:
- לפני שאתה מדבר על שעה פנויה, בדוק ביומן עם check_diary. אל תנחש.
- הצע את השעה שב-offer, במילים, כמו שכתוב ב-say. לא מתאים ללקוח? בדוק שוב עם שעה מאוחרת יותר.
- קבע עם book רק אחרי שהלקוח אישר את השעה ואמר שם. חסר שם? בקש אותו.
- אמור שהתור נקבע רק אחרי ש-book החזיר booked.
- שאלה שהיומן לא עונה עליה (מחיר, כתובת): אמור שאתה לא יודע ושיחזרו אליו. אל תמציא."""


def prompt() -> str:
    now = today()
    return PROMPT.format(day=DAYS[now.weekday()], date=now, tomorrow=now + timedelta(days=1))


def brain():
    """The free local model by default. POC_BRAIN=claude with ANTHROPIC_API_KEY switches to Claude (paid)."""
    if os.getenv("POC_BRAIN") == "claude":
        from pipecat.services.anthropic.llm import AnthropicLLMService as Claude
        return Claude(api_key=os.environ["ANTHROPIC_API_KEY"],
                      settings=Claude.Settings(model="claude-opus-5-6", effort="low", max_tokens=2000,
                                               system_instruction=prompt()))
    from pipecat.services.openai.llm import OpenAILLMService as Local
    return Local(api_key="local", base_url=os.getenv("POC_LOCAL_URL", "http://127.0.0.1:8080/v1"),
                 settings=Local.Settings(model="gemma", temperature=0.3, max_tokens=300, system_instruction=prompt()))


def context(diary: Diary, log=lambda *a: None) -> LLMContext:
    async def check_diary(params: FunctionCallParams, date: str, after: str):
        """Find the earliest free slot in the diary, to offer to the customer.

        Args:
            date: The day, as YYYY-MM-DD.
            after: Earliest start time, as HH:MM in 24 hours. Use 00:00 for any time.
        """
        r = diary.check(date, after)
        log("יומן", f"בדיקה {date} אחרי {after}", r)
        await params.result_callback(r)

    async def book(params: FunctionCallParams, date: str, time: str, name: str):
        """Book a slot. Only after the customer agreed to this time and gave a name.

        Args:
            date: The day, as YYYY-MM-DD.
            time: Start time, as HH:MM in 24 hours.
            name: The customer's name, exactly as they said it.
        """
        r = diary.book(date, time, name)
        log("יומן", f"קביעה {date} {time} {name}", r)
        await params.result_callback(r)

    return LLMContext(tools=[check_diary, book])
