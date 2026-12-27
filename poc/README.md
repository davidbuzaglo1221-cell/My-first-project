# סביבת בדיקה: ארבעה כלים בקוד פתוח, בלי תשלום

המודל רץ מקומית (ג'מה 4 של גוגל, רישיון Apache 2.0), בלי מפתח ובלי עלות לכל שימוש. המנוע הוא llama.cpp (רישיון MIT).

## הפעלת המודל
1. מנוע: `llama-server` (בנוי מ-llama.cpp; בענן, שבו גיטהאב חסום להורדות, בנינו אותו מקוד המקור שבחבילה `llama-cpp-python` 0.3.38).
2. מודל: `gemma-4-26B-A4B-it-UD-Q3_K_M.gguf` מתוך `unsloth/gemma-4-26B-A4B-it-GGUF` ב-Hugging Face, 12.7 ג"ב. במחשב עם פחות מ-16 ג"ב זיכרון: `google/gemma-4-12B-it-qat-q4_0-gguf`, 7 ג"ב (איטי יותר, ועברית חלשה יותר).
3. הפעלה:

```
llama-server -m gemma-4-26B-A4B-it-UD-Q3_K_M.gguf --host 127.0.0.1 --port 8080 -c 8192 -np 1 --reasoning off --cache-ram 0
```

המודל והמנוע לא נשמרים בגיטהאב, וצריך להוריד אותם מחדש בכל מחשב ענן חדש.

## 1. צוות סוכנים (CrewAI)

```
cd 01-crewai
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python crew.py "הנושא שלך"
```

נמדד: כ-5 וחצי דקות להרצה מלאה על 4 ליבות, בלי כרטיס מסך.

התוצאה של כל סוכן נשמרת ב-`output.md` ברגע שהיא מוכנה. הצוות רק כותב טיוטות ולא מפרסם כלום.
לסוכנים אין גישה לרשת, ולכן ה"חוקר" עובד מהידע של המודל בלבד.

## 2. אוטומציית דפדפן (browser-use)

```
cd 02-browser
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python agent.py   # במחשב עם מסך: חלון דפדפן נפתח מול העיניים
./run.sh                    # בענן: מסך וירטואלי, עם הקלטה ל-run.mp4
```

הסוכן ממלא טופס בדיקה מקומי (`form_site.py`) ושולח אותו. הבדיקה עוברת רק אם השרת קיבל בדיוק את הפרטים שביקשנו (`submission.json`), ולא לפי מה שהסוכן מספר.
נמדד: 167 שניות, 4 צעדים. להפעיל את המודל עם `-c 16384`. הסוכן מוגבל לעמוד הבדיקה (`allowed_domains`).
