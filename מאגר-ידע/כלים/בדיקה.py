"""בדיקת בריאות למאגר: קישורים שבורים, עמודים שלא באינדקס, כותרת חסרה, מקורות שלא נקלטו."""
import re, sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
WIKI, RAW = ROOT / "ויקי", ROOT / "מקורות"
LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)\)")
SPECIAL = {WIKI / "אינדקס.md", WIKI / "יומן.md"}

problems, linked, indexed = [], set(), set()
pages = sorted(WIKI.rglob("*.md"))
for page in pages:
    text = page.read_text(encoding="utf-8")
    name = page.relative_to(ROOT)
    if page not in SPECIAL and not (text.startswith("---\n") and all(k in text.split("---")[1] for k in ("כותרת:", "סוג:", "עודכן:"))):
        problems.append(f"חסרים פרטים בראש העמוד: {name}")
    for target in LINK.findall(text):
        if target.startswith(("http://", "https://", "#")):
            continue
        dest = (page.parent / unquote(target.split("#")[0])).resolve()
        if not dest.exists():
            problems.append(f"קישור שבור ב־{name}: {target}")
        if page == WIKI / "אינדקס.md":
            indexed.add(dest)
        elif dest != page:
            linked.add(dest)

for page in pages:
    if page in SPECIAL:
        continue
    if page not in indexed:
        problems.append(f"לא מופיע באינדקס: {page.relative_to(ROOT)}")
    if page not in linked and page.name != "תמונת-מצב.md":
        problems.append(f"אף עמוד לא מקשר אליו: {page.relative_to(ROOT)}")
for src in RAW.rglob("*"):
    if src.is_file() and src.name not in ("קרא-אותי.md", ".gitkeep") and src not in linked:
        problems.append(f"מקור שעוד לא נקלט: {src.relative_to(ROOT)}")

print("\n".join(problems) if problems else f"הכול תקין: {len(pages)} עמודים.")
sys.exit(bool(problems))
