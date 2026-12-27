"""POC 1: four CrewAI agents. Run: .venv/bin/python crew.py ["נושא"]"""
import os
import sys
from pathlib import Path

os.environ.setdefault("CREWAI_DISABLE_TELEMETRY", "true")
os.environ.setdefault("CREWAI_TRACING_ENABLED", "false")

from crewai import LLM, Agent, Crew, Process, Task

TOPIC = sys.argv[1] if len(sys.argv) > 1 else "טיפ אחד לחיסכון בזמן לבעלי עסקים קטנים"

# Free by default: an open model served locally by llama-server (see README.md).
# POC_BRAIN=claude switches to the paid Claude API and needs ANTHROPIC_API_KEY.
if os.environ.get("POC_BRAIN") == "claude":
    llm = LLM(
        model="anthropic/claude-opus-5-6",
        api_key=os.environ.get("ANTHROPIC_API_KEY") or "proxy-injected",
        base_url="https://api.anthropic.com",
        max_tokens=16000,
        reasoning_effort="low",
    )
else:
    llm = LLM(
        model="openai/gemma-4",
        api_key="local",
        base_url=os.environ.get("POC_LOCAL_URL", "http://127.0.0.1:8080/v1"),
        max_tokens=1200,
        temperature=0.6,
        timeout=900,
        context_window_size=8192,
    )

RULES = (
    "כותבים בעברית תקנית, טבעית וקצרה, בפנייה ברבים, כמו שישראלי מדבר. "
    "בלי אימוג'ים, בלי מילים באנגלית ובלי תרגום מילולי מאנגלית. "
    "לא ממציאים מספרים, מחקרים או מקורות."
)

STEPS = [
    ("חוקר", "למצוא את הטיפ המועיל ביותר בנושא",
     "בחן שלושה כיוונים לנושא: {topic}. בחר טיפ אחד מוחשי שאפשר ליישם היום בלי לקנות כלום, נמק במשפט, ותן שלושה צעדים לביצוע. אין לך גישה לרשת: סמן הערכה כהערכה.",
     "שלושה כיוונים, בחירה מנומקת ושלושה צעדים"),
    ("כותב", "להפוך ממצאים לפוסט שאנשים קוראים עד הסוף",
     "כתוב פוסט של עד 90 מילים על הטיפ שהחוקר בחר: פתיחה חזקה, הטיפ, הצעדים, קריאה לפעולה.",
     "טיוטת פוסט"),
    ("עורך", "לחדד, לקצר ולתקן",
     "ערוך את הטיוטה: הסר קלישאות, תקן עברית, ודא שאין טענה בלי בסיס. החזר נוסח סופי ומתחתיו עד שלושה שינויים שעשית.",
     "נוסח סופי ורשימת שינויים"),
    ("מפיץ", "להתאים את התוכן לערוצים",
     "על בסיס הנוסח הערוך הכן חבילת הפצה: פוסט לאינסטגרם, הודעת וואטסאפ קצרה, ושעת פרסום מוצעת (הערכה). זו טיוטה לאישור, לא מפרסמים.",
     "חבילת הפצה מוכנה לאישור"),
]

agents, tasks = [], []
for role, goal, description, expected in STEPS:
    agent = Agent(role=role, goal=goal, backstory=RULES, llm=llm, allow_delegation=False)
    agents.append(agent)
    tasks.append(Task(description=description, expected_output=expected, agent=agent, context=tasks[:]))

OUT = Path(os.environ.get("POC_OUT", "output.md"))
OUT.write_text(f"# {TOPIC}\n", encoding="utf-8")


def save(output):
    """Write each agent's work as soon as it is ready: a local model is slow."""
    if not output.raw.strip():
        raise RuntimeError(f"פלט ריק מהסוכן {output.agent}")
    with OUT.open("a", encoding="utf-8") as f:
        f.write(f"\n## {output.agent.strip()}\n\n{output.raw.strip()}\n")


result = Crew(agents=agents, tasks=tasks, process=Process.sequential, task_callback=save).kickoff(inputs={"topic": TOPIC})
print(OUT.read_text(encoding="utf-8"))
print("אסימונים:", result.token_usage.total_tokens)
