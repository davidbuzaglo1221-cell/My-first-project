"""POC 1: four CrewAI agents on Claude. Run: .venv/bin/python crew.py ["נושא"]"""
import os
import sys
from pathlib import Path

os.environ.setdefault("CREWAI_DISABLE_TELEMETRY", "true")
os.environ.setdefault("CREWAI_TRACING_ENABLED", "false")

from crewai import LLM, Agent, Crew, Process, Task

TOPIC = sys.argv[1] if len(sys.argv) > 1 else "טיפ אחד לחיסכון בזמן לבעלי עסקים קטנים"

# In the cloud the network proxy swaps the dummy key for the real one.
llm = LLM(
    model="anthropic/claude-opus-5-6",
    api_key=os.environ.get("ANTHROPIC_API_KEY") or "proxy-injected",
    base_url=os.environ.get("POC_CLAUDE_URL", "https://api.anthropic.com"),
    max_tokens=16000,
    reasoning_effort="low",
)

RULES = "כותבים בעברית טבעית וקצרה. לא ממציאים מספרים, מחקרים או מקורות."

STEPS = [
    ("חוקר", "למצוא את הטיפ המועיל ביותר בנושא",
     "בחן שלושה כיוונים לנושא: {topic}. בחר אחד, נמק במשפט, ותן שלושה צעדים לביצוע. אין לך גישה לרשת: סמן הערכה כהערכה.",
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

result = Crew(agents=agents, tasks=tasks, process=Process.sequential).kickoff(inputs={"topic": TOPIC})

parts = [f"# {TOPIC}"]
parts += [f"## {step[0]}\n\n{out.raw}" for step, out in zip(STEPS, result.tasks_output, strict=True)]
if any(not out.raw.strip() for out in result.tasks_output):
    sys.exit("סוכן החזיר פלט ריק")
Path(os.environ.get("POC_OUT", "output.md")).write_text("\n\n".join(parts) + "\n", encoding="utf-8")
print("\n\n".join(parts))
print("\nאסימונים:", result.token_usage.total_tokens)
