from html import escape as e
import base64,io
from PIL import Image
from data import *
im=Image.open("out/מסך-סיום.png").convert("RGB").resize((540,960));bf=io.BytesIO();im.save(bf,"JPEG",quality=82)
endimg=base64.b64encode(bf.getvalue()).decode()
n=0
def copy(txt,label,ltr=True):
    global n;n+=1
    return f'<div class=cp><div class=ch><span>{label}</span><button data-c=p{n}>העתקה</button></div><pre id=p{n} {"dir=ltr lang=en" if ltr else ""}>{e(txt)}</pre></div>'
a=lambda u,t:f'<a href="{e(u)}" target=_blank rel=noopener>{t}</a>'
f=lambda x:f"{x:g}"
bar="".join(f'<a href="#s{i}" class={s["kind"]} style="flex:{s["b"]-s["a"]}" title="{s["t"]}"><b>{i}</b></a>' for i,s in enumerate(S,1))
script="".join(f'<tr><td class=tm>{f(s["a"])}–{f(s["b"])}</td><td><b>{s["t"]}.</b> {s["see"]}'+"".join(f'<p class=ln><i>{w}</i>{l}</p>' for w,l in s["say"])+'</td></tr>' for s in S)
refs="".join(f'<article><h3>{t}</h3><p>{h}</p>{copy(p,"פרומפט לתמונה")}<p class=up><b>מה להעלות:</b> {u}</p><p><b>שומרים בשם:</b> {nm}</p></article>' for t,nm,p,h,u in REFS)
def shot(i,s):
    ai=s["kind"]=="ai"
    o=f'<article id=s{i} class=shot><header><span class=num>{i}</span><div><h3>{s["t"]}</h3><p class=meta>{f(s["a"])} עד {f(s["b"])} שניות · {f(s["b"]-s["a"])} שניות בסרט · {"נוצר בגוגל פלואו" if ai else "חומר אמיתי"}</p></div><label><input type=checkbox id=d{i}> בוצע</label></header>'
    o+=f'<p class=see>{s["see"]}</p><dl>'
    for k,v in (("מצלמה","cam"),("תאורה","light"),("צליל","snd"),("מעבר","tr")): o+=f'<div><dt>{k}</dt><dd>{s[v]}</dd></div>'
    o+=f'<div><dt>דיאלוג</dt><dd>{"<br>".join(f"<b>{w}:</b> {l}" for w,l in s["say"]) or "בלי מילים"}</dd></div>'
    o+=f'<div><dt>{"תמונות להעלות" if ai else "חומר"}</dt><dd class=gold>{s["up"]}</dd></div>'
    if s["fx"]: o+=f'<div><dt>אפקטים</dt><dd>{" · ".join(a(u,t) for t,u in s["fx"])}</dd></div>'
    o+='</dl>'
    if s.get("film"): o+=f'<p><b>איך עושים:</b> {s["film"]}</p>'
    if s["t"]=="הזמנת התור": o+=f'<p>{a(BOOK,"פתיחת דף הזמנת התור")}</p>'
    if ai:
        o+=f'<h4>שלב א: תמונת הפתיחה (חינם)</h4>{copy(s["img"],"פרומפט לתמונה")}<p class=he><b>בעברית:</b> {s["ih"]}</p>'
        o+=f'<h4>שלב ב: התנועה (12 קרדיטים)</h4>{copy(s["mot"]+" "+M,"פרומפט לווידאו")}<p class=he><b>בעברית:</b> {s["mh"]} {ME}</p><p>{a(FLOW,"פתיחת גוגל פלואו")}</p>'
    elif s["mot"]:
        o+=f'<details><summary>גיבוי, רק אם אי אפשר לצלם</summary>{copy(s["mot"]+" "+M,"פרומפט לווידאו")}<p class=he><b>בעברית:</b> {s["mh"]}</p><p>{a(FLOW,"פתיחת גוגל פלואו")}. עולה 12 קרדיטים נוספים.</p></details>'
    return o+'</article>'
MUS="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100795&Search=Search"
CRED='"Covert Affair" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/'
POST=f"""סבתא שלו לא חיכתה שהוא ייזכר.
היא לקחה את הקורקינט, את החבילה, ואת העניינים לידיים.

יש לך חבר שהוא החבילה? תייג אותו.

הזמנת תור בקישור שבפרופיל:
{BOOK}
סמילנסקי 12, ראשון לציון

מוזיקה:
{CRED}"""
lines={}
for i,s in enumerate(S,1):
    for w,l in s["say"]: lines.setdefault(w,[]).append((i,l))
how={"סבתא":"אישה אמיתית מהמשפחה, בת 60 ומעלה. שקטה, איטית, בלי למשחק מצחיק. היא מנהלת מבצע, לא מספרת בדיחה.","נכד":"חבר בן 20 ומשהו. לפני כל טייק עושה עשרים קפיצות, כדי שההתנשפות תהיה אמיתית.","דוד":"אתה. נמוך, רגוע וקרוב למיקרופון, כאילו אתה מדבר עם אדם אחד בכיסא."}
voice="".join(f'<article><h3>{w}</h3><p>{how[w]}</p><ol class=vl>'+"".join(f'<li>{l} <small>(שוט {i})</small></li>' for i,l in ls)+'</ol></article>' for w,ls in lines.items())
cost=sum(12 for s in S if s["kind"]=="ai")
html=f"""<!DOCTYPE html><html lang=he dir=rtl><head><meta charset=utf-8><title>שוד הסבתא, חבילת הפקה</title>
<meta name="claude:search" content="חבילת הפקה לפרסומת וידאו אנכית קומית בסגנון סרט שוד: תסריט לפי שניות, סטוריבורד, פרומפטים להעתקה לכל שוט, הנחיות קול, קישורי סאונד והוראות עריכה. עיצוב כהה בגווני ספיה ושנהב, עם ציר זמן וכפתורי העתקה.">
<meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@500;800&family=Heebo:wght@400;600&display=swap">
<style>
:root{{color-scheme:dark;--bg:#15100b;--s:#211911;--ink:#f1eadc;--mut:#bdb09a;--g:#d7b27a;--r:#b5432f;--l:#3b2f22}}
*{{box-sizing:border-box;min-width:0}}html{{scroll-behavior:smooth;scroll-padding-top:70px}}
body{{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 Heebo,Arial,sans-serif;overflow-x:clip}}
main,.top{{max-width:1000px;margin:auto;padding-inline:18px}}h1,h2,h3{{font-family:"Frank Ruhl Libre",serif;line-height:1.1;text-wrap:balance}}
.hero{{background:linear-gradient(#5b3720,#7d4a27 50%,#15100b 96%),#15100b}}.top{{padding-block:34px 20px}}
h1{{font-size:clamp(42px,9vw,76px);margin:0 0 10px;font-weight:800}}.hero p{{max-width:56ch;margin:0 0 12px}}.hero svg{{display:block;width:100%;height:auto;margin-top:6px}}
h2{{font-size:36px;margin:64px 0 14px}}h3{{font-size:25px;margin:0 0 8px}}h4{{margin:24px 0 8px;font-size:18px}}
a{{color:var(--g);text-underline-offset:4px}}nav{{position:sticky;top:0;z-index:2;background:#15100bf2;border-block:1px solid var(--l)}}
nav div{{display:flex;gap:22px;overflow-x:auto;max-width:1000px;margin:auto;padding:0 18px;scrollbar-width:none}}nav a{{flex:none;color:var(--ink);text-decoration:none;padding:12px 0;font-size:15px}}
.bar{{display:flex;gap:3px;margin:14px 0 6px;direction:rtl}}.bar a{{height:56px;display:grid;place-items:center;text-decoration:none;color:#15100b;background:var(--g);border-radius:4px}}.bar .real{{background:var(--ink)}}
table{{width:100%;border-collapse:collapse}}td{{padding:14px 0;border-top:1px solid var(--l);vertical-align:top}}.tm{{width:86px;color:var(--g);font-variant-numeric:tabular-nums;white-space:nowrap;direction:ltr;text-align:right;padding-left:14px}}
.ln{{margin:6px 0 0;font:500 21px/1.35 "Frank Ruhl Libre",serif}}.ln i{{font:600 14px Heebo;color:var(--g);margin-left:10px}}
article{{border-top:1px solid var(--l);padding:26px 0}}.shot header{{display:flex;gap:14px;align-items:center}}.shot header div{{flex:1}}.num{{font:800 46px/1 "Frank Ruhl Libre",serif;color:var(--g);width:52px}}
.meta{{margin:0;color:var(--mut);font-size:14px}}label{{display:flex;gap:8px;align-items:center;min-height:44px;font-size:15px}}input{{width:24px;height:24px;accent-color:var(--g)}}.see{{font-size:19px}}
dl{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px 28px;margin:0 0 10px}}dt{{color:var(--mut);font-size:14px}}dd{{margin:0}}.gold{{color:var(--g);font-weight:600}}
.cp{{background:var(--s);border-radius:12px;overflow:hidden;margin:8px 0}}.ch{{display:flex;justify-content:space-between;align-items:center;padding:8px 14px 8px 8px;border-bottom:1px solid var(--l);font-size:14px;color:var(--mut)}}
button{{font:600 16px Heebo,Arial;min-height:44px;padding:0 22px;border:0;border-radius:22px;background:var(--ink);color:#15100b;cursor:pointer}}button.ok{{background:var(--g)}}:focus-visible{{outline:3px solid var(--g);outline-offset:3px}}
pre{{margin:0;padding:14px;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 Heebo,Arial;max-height:180px;overflow-y:auto;color:#ddd2bf}}
.he{{color:#ddd2bf}}li{{margin-bottom:8px}}.two{{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:32px}}.two img{{width:100%;border-radius:14px;border:1px solid var(--l)}}
.note{{background:var(--s);border-radius:12px;padding:16px 18px}}details summary{{min-height:44px;cursor:pointer;color:var(--g);padding-top:10px}}small{{color:var(--mut)}}
@media(max-width:640px){{.two{{grid-template-columns:1fr}}.two img{{max-width:260px}}.tm{{width:74px;font-size:14px}}.bar a{{height:46px;font-size:13px}}h2{{font-size:31px}}}}
@media(prefers-reduced-motion:reduce){{html{{scroll-behavior:auto}}}}
</style></head><body>
<div class=hero><div class=top><h1>שוד הסבתא</h1><p>החבילה המסתורית. פרסומת אנכית של 37 שניות: שמונה שוטים מגוגל פלואו, ארבעה מחומר אמיתי שלך. בלי לשלם.</p>
<svg viewBox="0 0 900 250" role=img aria-label="סבתא על קורקינט עם חבילה, והנכד רץ אחריה"><circle cx=640 cy=150 r=86 fill="#f0b566"/><path d="M0 205V120h70v-34h90v60h60V96h110v70h70v-50h96v74h404v15z" fill="#3a2416"/><path d="M0 205h900v45H0z" fill="#15100b"/><path d="M0 205h900" stroke="#d7b27a" stroke-width=2 />
<g><path d="M196 213l22-132M190 213H318" stroke="#0c0906" stroke-width=9 stroke-linecap=round /><path d="M200 82h40" stroke="#0c0906" stroke-width=8 stroke-linecap=round /><circle cx=192 cy=217 r=14 fill="#0c0906" stroke="#d7b27a" stroke-width=3 /><circle cx=318 cy=217 r=14 fill="#0c0906" stroke="#d7b27a" stroke-width=3 />
<path d="M266 206l6-48h24l2 48z" fill="#2a1a12"/><path d="M262 78c22-10 44-2 48 20l22 74c-22 12-56 14-76 6z" fill="#c08d54"/><path d="M310 98l22 74c-10 6-22 9-34 10z" fill="#8d6034"/><path d="M276 92l-46-4" stroke="#c08d54" stroke-width=17 stroke-linecap=round /><circle cx=226 cy=87 r=9 fill="#0c0906"/><circle cx=276 cy=52 r=22 fill="#e7b88e"/><path d="M252 48c0-34 52-36 52 2l-2 10-14-8z" fill="#0c0906"/><path d="M290 54c14 2 16 14 6 20-6-4-8-12-6-20z" fill="#e8e2d6"/><path d="M252 48l28 2-4 12-20-2z" fill="#0c0906"/><circle cx=292 cy=72 r=3 fill="#fff"/>
<path d="M156 112h50l-6 44h-50z" fill="#0c0906"/><path d="M178 112l-6 44M153 134h50" stroke="#f1eadc" stroke-width=5 /></g>
<g stroke-linecap=round fill=none><path d="M676 158l-34 26-18 26M684 158l24 24 34 6" stroke="#17110c" stroke-width=15 /><path d="M622 212h-16M744 190l4 14" stroke="#f1eadc" stroke-width=9 /><path d="M664 106l-44-8M690 112l34 24 20-14" stroke="#8b8880" stroke-width=14 /></g><path d="M656 92c20-8 40-2 42 14l-4 56-30 2z" fill="#8b8880"/><circle cx=668 cy=72 r=18 fill="#c98f63"/><path d="M652 66c-10-26 12-36 22-28 14-10 34 2 30 16 12 8 6 26-6 26-4 8-14 10-18 4 2-10-8-20-28-18z" fill="#1b100a"/></svg></div></div>
<nav><div><a href="#script">תסריט</a><a href="#need">מה צריך ממך</a><a href="#how">איך עובדים</a><a href="#refs">דמויות</a><a href="#shots">שוטים</a><a href="#voice">קול</a><a href="#sound">מוזיקה</a><a href="#edit">עריכה</a><a href="#post">פרסום</a></div></nav>
<main>
<p class=note style="margin-top:28px"><b>לפני שמייצרים וידאו:</b> התסריט המקורי שלך לא נמצא בקבצים ובשיחות שיש לי גישה אליהן. הנוסח כאן הוא טיוטה שלי, בנויה רק מהחלקים שכתבת: סבתא, חבילה, קורקינט, נכד, הזמנת תור וטוויסט. הטוויסט שהצעתי: <b>החבילה המסתורית היא הנכד עצמו.</b></p>
<h2 id=script>התסריט לפי שניות</h2><div class=bar>{bar}</div><p><small>זהב: נוצר בגוגל פלואו. שנהב: חומר אמיתי. נגיעה במספר פותחת את השוט.</small></p><table>{script}</table>
<h2 id=need>מה צריך ממך</h2><ol>
<li><b>צילום של העמדה שלך</b>, לאורך, בלי אנשים. בעזרתו השוטים במספרה ייראו כמו המקום שלך (שוטים 6, 8, 11).</li>
<li><b>סרטון שלך פותח קופסה שחורה ומוציא גלימה</b> (שוט 7). זה מה ששומר על הפנים האמיתיות שלך.</li>
<li><b>שלוש תספורות אמיתיות שסיימת</b>, וסרטון קצר שלך עובד עם המכונה (שוט 10). רק באישור הלקוחות.</li>
<li><b>הקלטת מסך</b> של דף הזמנת התור (שוט 9).</li><li><b>קובץ הלוגו המקורי</b>, עדיף עם רקע שקוף (מסך הסיום).</li></ol>
<p>את הסבתא, הנכד, החבילה והקורקינט מייצרים בחינם. אם סבתא אמיתית מהמשפחה מסכימה להשתתף, צילום שלה יכול להחליף את דף הדמות.</p>
<h2 id=how>איך עובדים</h2><p>הכל נעשה באתר אחד: {a(FLOW,"גוגל פלואו")}. נכנסים מכרום במחשב, עם חשבון גוגל רגיל של מי שמעל גיל 18. לא לוחצים על שום כפתור של שדרוג או רכישת קרדיטים.</p>
<ol><li><b>תמונה:</b> נוגעים בשם המודל ליד תיבת הטקסט, בוחרים תמונה ואז ננו בננה 3 (Nano Banana 3). יחס 9:16 לשוטים, תוצאה אחת. מעלים את התמונות שכתובות בשוט ומדביקים את הפרומפט.</li>
<li><b>בודקים את התמונה:</b> פנים, אצבעות, קסדה וסרט על החבילה. לא מושלם? מייצרים שוב, זה חינם. ממשיכים לווידאו רק עם תמונה טובה.</li>
<li><b>וידאו:</b> עוברים לווידאו, בוחרים אומני פלאש (Omni Flash), מוסיפים את התמונה כפריים פתיחה (Add start frame). יחס 9:16, <b>ארבע שניות</b>, איכות 720, <b>תוצאה אחת</b>. לפני הלחיצה מוודאים שהמחיר המוצג הוא 12 קרדיטים.</li>
<li><b>מורידים</b> ושומרים לפי מספר השוט: 01, 02 וכן הלאה.</li></ol>
<table><tr><td class=tm style="direction:rtl">יום 1</td><td>שלושת דפי הדמות, כל שמונה תמונות הפתיחה, ווידאו לשוטים 1, 2, 3, 4 (48 קרדיטים).</td></tr><tr><td class=tm style="direction:rtl">יום 2</td><td>וידאו לשוטים 5, 6, 8, 11 (48 קרדיטים).</td></tr><tr><td class=tm style="direction:rtl">יום 3</td><td>עד ארבעה תיקונים, ואז עריכה.</td></tr></table>
<p><b>מה בדקתי:</b> לפי דפי העזרה של גוגל, חשבון חינמי מקבל 50 קרדיטים ביום שלא נצברים, ישראל נתמכת, תמונות לא עולות קרדיטים (עד 20 ביום במודל הזה). הסרטון כולו צריך {cost} קרדיטים. בין 16:00 ל־19:00 בערך ייתכן שלא תוכל לייצר וידאו בחינם; תמונות כן.</p>
<p><b>זכויות וסימן מים:</b> גוגל לא טוענת לבעלות על מה שיצרת, והשימוש כפוף לתנאים שלה. בכל תוצר יש סימון בלתי נראה, ובחלק מהמדינות גם סימן גלוי. על ישראל לא מצאתי תשובה רשמית, לכן בודקים את הקליפ הראשון לפני שממשיכים. את {a("https://support.google.com/flow/answer/16353333?hl=iw","דף העזרה הרשמי")} כדאי לפתוח פעם אחת לפני פרסום.</p>
<p><b>האתרים האחרים מהרשימה שלך לא נכנסו:</b> קלינג בחינם אוסרת שימוש מסחרי. בפיקסוורס, באילבן לאבס ובפיש אודיו החינם מוגבל לפי הבדיקות שמצאתי לשימוש לא מסחרי. מנוע אחד גם שומר על דמויות אחידות.</p>
<h2 id=refs>קודם כל: הדמויות</h2><p>יוצרים פעם אחת, ומעלים אותן שוב בכל שוט. ככה הסבתא נשארת אותה סבתא. {a(FLOW,"פתיחת גוגל פלואו")}</p>{refs}
<h2 id=shots>השוטים</h2>{"".join(shot(i,s) for i,s in enumerate(S,1))}
<h2 id=voice>הקלטת הקול</h2><p>שלושה קולות אמיתיים, בטלפון. אנושי יותר מכל קול ממוחשב, וחינם. אם תרצה לשנות מילה, שנה גם בכתובית.</p>{voice}
<h3>איך מקליטים</h3><ul><li>אפליקציית ההקלטות של הטלפון, בחדר קטן עם בגדים או שמיכות, מזגן כבוי.</li><li>הטלפון במרחק כף יד מהפה, קצת מהצד. שלושה טייקים לכל משפט, עם שנייה שקט לפני ואחרי.</li></ul>
<h3>איך משפרים</h3><p>ב{a("https://www.audacityteam.org/download/","אודסיטי")}, תוכנה חינמית, בסדר הזה: הפחתת רעש 8 דציבל לפי קטע של שקט, חיתוך תדרים נמוכים מתחת ל־80 הרץ, דחיסה עדינה ביחס 3 ל־1, ונורמליזציה לשיא של מינוס 3 דציבל. לשורות של הנכד לא מנקים את ההתנשפות.</p>
<h2 id=sound>מוזיקה ואפקטים</h2><p><b>המוזיקה:</b> {a(MUS,"קטע ג'ז של סרט שוד, מאת קווין מקלאוד")}. חינם גם לפרסומת, בתנאי שהקרדיט מופיע בפוסט. הוא כבר בתוך הטקסט המוכן לפרסום.</p>
<table><tr><td class=tm>0–2.5</td><td>חזק מהרגע הראשון.</td></tr><tr><td class=tm>2.5–6</td><td>בס שקט מתחת לדיאלוג.</td></tr><tr><td class=tm>6–17.5</td><td>חוזרת במלואה, עם עצירה קצרה ברמזור.</td></tr><tr><td class=tm>17.5–23.5</td><td><b>שקט מוחלט.</b> כאן הבדיחה קורית.</td></tr><tr><td class=tm>23.5–37</td><td>חוזרת על פעמון האיגרוף ונסגרת במסך הסיום.</td></tr></table>
<p>קישור לכל אפקט נמצא בתוך השוט שלו. האפקטים מביגסאונדבנק חופשיים לשימוש מסחרי בלי קרדיט, ופעמון הדלת ממיקסקיט חינם לפי הרישיון שלהם. בחרתי לפי השם, האורך והרישיון ולא האזנתי להם, אז הקשב לפני שמניחים. את זמזום הקורקינט לוקחים מתוך הקליפים עצמם.</p>
<h2 id=edit>העריכה</h2><p>ב{a("https://www.blackmagicdesign.com/products/davinciresolve","דה־וינצ'י ריזולב")}, הגרסה החינמית. מתאימה למק שלך ומותרת לשימוש מסחרי. לא לוחצים על גרסת סטודיו, היא בתשלום.</p>
<ol><li>פרויקט חדש: 1080 על 1920, 24 פריימים בשנייה.</li><li>מניחים את השוטים לפי הסדר 1 עד 12, וחותכים כל אחד לזמן שבטבלת התסריט. מכל קליפ בוחרים את החלק הכי חי, ומוותרים על חצי השנייה הראשונה.</li><li>מניחים את הקולות. השורה נכנסת שלושה פריימים אחרי החיתוך, לא יחד איתו.</li><li>מוזיקה ואפקטים. כשמישהו מדבר, המוזיקה יורדת ב־10 דציבל.</li><li>כתוביות: 12 תמונות שקופות מוכנות מתוך הקובץ ששלחתי, על כל המסך, מספר מול מספר. העברית כבר מסודרת מימין לשמאל.</li></ol>
<table>{"".join(f'<tr><td class=tm>{f(x)}–{f(y)}</td><td><small>{i:02d}</small> {c}</td></tr>' for i,(x,y,c) in enumerate(CAP,1))}</table>
<ol start=6><li>צבע אחיד לכולם: רוויה 80 אחוז, צללים מעט חמים, הורדה קלה של האור הבהיר, וגרעין סרט עדין. זה מה שמחבר בין הצילום שלך לשוטים המיוצרים.</li><li>לשוטים המיוצרים מוסיפים רעד מצלמה קטן מאוד, חוץ משוט 5 שנשאר דומם.</li><li>ייצוא: 1080 על 1920, קובץ וידאו רגיל (H.264), עוצמה של מינוס 14.</li></ol>
<p class=note><b>בדיקה אחרונה, על הטלפון:</b> בלי קול, מבינים את הסיפור? השקט לפני "אתה החבילה" מרגיש קצת ארוך מדי? מצוין, ככה הוא אמור להיות.</p>
<h2 id=end>מסך הסיום</h2><div class=two><div><p>מוכן כתמונה בגודל מלא. השליש העליון ריק בכוונה, ללוגו המקורי שלך. הקוד נסרק ומוביל לדף ההזמנה האמיתי:</p><p>{a(BOOK,"דף הזמנת התור שלך")}</p><p>קישור בתוך סרטון לא נלחץ באינסטגרם, לכן שמים אותו גם בפרופיל.</p></div><img src="data:image/jpeg;base64,{endimg}" alt="מסך הסיום: תזמין תור, לפני שסבתא תזמין"></div>
<h2 id=post>הפרסום</h2>{copy("סבתא גנבה לי את הקורקינט","כותרת על תמונת השער",False)}{copy(POST,"טקסט לפוסט",False)}{copy(BOOK,"קישור לפרופיל")}
<ul><li><b>תמונת שער:</b> שוט 1, סבתא מול המצלמה.</li><li><b>מפעילים את התווית של תוכן שנוצר בבינה מלאכותית</b> בזמן ההעלאה.</li><li><b>בודקים לפני:</b> פתיחת הקישור מהטלפון, והזמנת תור אחת לניסיון.</li></ul><div style="height:60px"></div>
</main><script>{{
document.addEventListener('click',async ev=>{{const b=ev.target.closest('[data-c]');if(!b)return;const p=document.getElementById(b.dataset.c);let ok=1;try{{await navigator.clipboard.writeText(p.textContent)}}catch(x){{ok=0;const r=document.createRange();r.selectNodeContents(p);const s=getSelection();s.removeAllRanges();s.addRange(r)}}b.textContent=ok?'הועתק':'סומן, אפשר להעתיק';b.classList.add('ok');setTimeout(()=>{{b.textContent='העתקה';b.classList.remove('ok')}},1800)}});
let d={{}};try{{d=JSON.parse(localStorage.heist||'{{}}')}}catch(x){{}}
document.querySelectorAll('input[type=checkbox]').forEach(c=>{{c.checked=!!d[c.id];c.onchange=()=>{{d[c.id]=c.checked;try{{localStorage.heist=JSON.stringify(d)}}catch(x){{}}}}}})
}}</script></body></html>"""
open("out/index.html","w").write(html)
