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

## 3. תזמון פוסטים (Postiz)

```
cd 03-postiz
./up.sh                  # מרים את Postiz מהקבצים הרשמיים (צריך Docker Desktop). אחר כך: http://localhost:4007
python3 posts.py         # בודק את posts.csv ומכין את posts.json. שום דבר לא נשלח
POSTIZ_API_KEY=... python3 posts.py send    # שומר בפוסטיז כטיוטות
```

- `posts.csv`: תאריך, שעה (שעון ישראל), ערוץ וטקסט. `posts.json`: אותם פוסטים במבנה של ה-API, בשעון עולמי. ל-Postiz אין ייבוא CSV, ולכן `posts.py` ממיר ושולח.
- ברירת המחדל היא טיוטה. פרסום אמיתי רק עם `--schedule`, ואינסטגרם דורש תמונה.
- אחרי ההרשמה הראשונה: להוסיף `DISABLE_REGISTRATION=true` ל-`official/.env` ולהריץ שוב.
- כדי לחבר אינסטגרם אמיתי צריך חשבון עסקי ואפליקציית מפתחים של Meta.
- נבדק: Postiz נבנה כאן מקוד המקור (גרסה b38eb7d) ורץ עם מסדי הנתונים; שלושת הפוסטים נשמרו כטיוטות דרך ה-API ומופיעים ביומן (`calendar.png`), מול ערוץ דמה שנוסף ישירות למסד הנתונים.
- לא נבדק: `up.sh` עד הסוף, כי התמונה המוכנה של Postiz יושבת על שרת שחסום בסביבת הענן. הגדרות ה-Compose עצמן נבדקו.

## 4. סוכן קולי לתורים (Pipecat)

```
cd 04-voice
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python simulate.py           # שיחת הבדיקה בטקסט. עם --chat אתה הלקוח
.venv/bin/hf download notmax123/BlueV3-onnx --include "onnx/*" --include "voices/*" --include "frontend/*" --local-dir models/bluev3_onnx
.venv/bin/hf download ivrit-ai/whisper-large-v3-turbo-ct2 --local-dir models/ivrit-turbo
.venv/bin/python voice.py --file       # אותה שיחה בקול, מהקלטה
.venv/bin/python voice.py              # מיקרופון ורמקול (להתקין גם pipecat-ai[local])
```

- המודל המקומי צריך לרוץ עם `--jinja -c 4096`. מעבר לקלוד (בתשלום): `POC_BRAIN=claude` ו-`ANTHROPIC_API_KEY`.
- הכללים יושבים ב-`diary.py` ולא בהנחיה: קובעים רק שעה שהוצעה, רק אחרי שהלקוח ענה, רק עם שם, ובלי כפילויות. הבדיקה קוראת את היומן, לא את מה שהסוכן מספר.
- הקול קורא טקסט מנוקד מתוך `nikud.txt`. מילה שלא שם נקראת לפי ניחוש של המנוע ומודפסת בסוף, כדי להוסיף אותה.
- נמדד על 4 ליבות בלי כרטיס מסך: כ-30 שניות עד תשובה קולית. לשיחת טלפון אמיתית צריך כשנייה, כלומר מודל מהיר בענן או מחשב חזק.
- לא נבדק: מיקרופון חי, טלפוניה, וקלוד האמיתי (רק מבנה הבקשה, מול שרת דמה). ביום שישי "מחר" הוא שבת והיומן סגור, ולכן שיחת הבדיקה תיכשל אז.
