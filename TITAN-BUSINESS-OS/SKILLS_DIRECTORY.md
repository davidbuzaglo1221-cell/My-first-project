# ספריית הסקילים והכלים

כל הסקילים יושבים ב-`.claude/skills/` (בתוך הפרויקט, נשמרים ב-GitHub). נבדקו: מקור רשמי, פעילות, רישיון, כפילות, סיכון.
בדיקת סביבה (22.11.2026): ענן Linux, 4 מעבדים, 15GB זיכרון, 56GB דיסק, **בלי GPU**. Node 22, Python 3.13, ffmpeg, Chromium, Docker (לא רץ).

## הותקן ונבדק בפועל
| כלי | מקור | רישיון | מה הותקן | בדיקה |
|---|---|---|---|---|
| ניקוד לקריינות עברית | נבנה בבית (13.12.2026) | שלנו | hebrew-nikud-voice: הקריין קורא טקסט מנוקד במלואו, הכתוביות בלי ניקוד; בודק שעוצר הקלטה בלי ניקוד | **בודק רץ על 6 משפטי ניסיון ועל הסרטון האחרון ✓** |
| תמונה לסרטון עם תנועת מצלמה | נבנה בבית (28.12.2026) על Depth Anything V2 Small, LaMa, BiRefNet lite | שלנו; Apache-2.0, MIT | photo-to-video | **שלוש תמונות רונדרו ונבדקו בעין ✓** |
| עריכת וידאו בפקודה אחת | kajisho5/ffmpeg-skill (גרסה 5.5.2, 28.12.2026) | MIT | ffmpeg-skill: חיתוך, סרטון לאורך עם מעקב פנים, כתוביות, עוצמה. התוכנה והמודל (כ-290MB) יורדים מחדש בכל שיחה, לפי `HEBREW.md` | **סרטון לאורך עם כתוביות בעברית ✓**; זיהוי הדיבור טועה במילים, לכן מתקנים נוסח לפני צריבה |
| Superpowers | obra/superpowers | MIT | brainstorming, writing-plans, executing-plans, systematic-debugging, test-driven-development, verification-before-completion, subagent-driven-development, dispatching-parallel-agents | נטען ✓ |
| find-skills + CLI | vercel-labs/skills | MIT | find-skills; ה-CLI רץ ב-`npx skills` | נטען ✓ |
| UI UX Pro Max | nextlevelbuilder/ui-ux-pro-max-skill | MIT | ui-ux-pro-max (מאגר סגנונות, פלטות, פונטים) | חיפוש רץ ✓ |
| Emil Kowalski | emilkowalski/skills | MIT | apple-design, emil-design-eng, improve-animations, review-animations, animation-vocabulary, choreograph, learn-taste | נטען ✓ |
| Impeccable | pbakaus/impeccable | Apache-2.0 | impeccable (polish / critique / audit, תופס "AI slop") | נטען ✓ |
| HyperFrames | heygen-com/hyperframes | Apache-2.0 | hyperframes, hyperframes-cli, hyperframes-registry, reverse-any-video, style-sampling, motion-doctrine, captions-overlay | **רינדור אמיתי 10 שניות ✓** |
| Animate | cth9191/animate | MIT | animate (7 סגנונות ציור) | **רינדור MP4 עם פסקול ✓** |
| code-cartoon | famfamfam/code-cartoon | MIT | code-cartoon (מצויר, קומיקס, 3D) | רץ על HyperFrames ✓ |
| Remotion | remotion-dev/skills | חינם ליחיד ועד 3 עובדים | remotion-* (הותקן קודם) | reel-01..03 ✓ |
| Marketing Skills | coreyhaines31/marketingskills | MIT | 20 מתוך 53: copywriting, social, offers, pricing, launch, content-strategy, competitors, customer-research, marketing-ideas, ad-creative, video, lead-magnets, seo-audit, ai-seo, cold-email, emails, sales-enablement, marketing-psychology, cro, marketing-plan | נטען ✓ |
| agent-browser | vercel-labs/agent-browser | Apache-2.0 | CLI גלובלי 0.43 + סקיל | **פתח דף ב-GitHub וקרא כותרת ✓** |
| Playwright | microsoft/playwright | Apache-2.0 | מותקן מראש בסביבה | ✓ |

**הערות התקנה:** agent-browser ו-HyperFrames צריכים `AGENT_BROWSER_EXECUTABLE_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`. ל-animate: Playwright באותה גרסה כמו הסביבה (1.63.0). אתרים חדשים צריכים אישור ברשימת הרשת של הסביבה.

## סבב התקנה 13.12.2026 (17 מאגרים שדוד שלח)
`/plugin` לא קיים בסביבת הענן, ולכן כל מאגר הורד, נקרא, נבדק (רישיון, סריקת שליחת נתונים ופקודות מסוכנות) והועתק לתוך הפרויקט. שני מקומות:
- **פעילים** (`.claude/skills/`, נטענים בכל שיחה): רק מה שדוד צריך באמת, כדי שרשימת הסקילים לא תיחתך.
- **ספרייה** (`TITAN-BUSINESS-OS/skill-library/`, 463 סקילים): מותקנת ולא נטענת. כשאין סקיל פעיל מתאים, `director` מחפש ב-`CATALOG.md`, קורא את הסקיל ומשתמש בו. דוד לא כותב שום סלש. הקטלוג נבנה מחדש ב-`TITAN-BUSINESS-OS/scripts/build-skill-catalog.sh`.

| מאגר | רישיון | פעיל | בספרייה | בדיקה |
|---|---|---|---|---|
| obra/superpowers | MIT | 8 הקיימים עודכנו + requesting-code-review, receiving-code-review, finishing-a-development-branch, using-git-worktrees, writing-skills | using-superpowers, diagnosing-superpowers | נטען ✓ |
| DietrichGebert/ponytail | MIT | ponytail | 6 נוספים (review, audit, debt...) | נטען ✓ |
| nextlevelbuilder/ui-ux-pro-max-skill | MIT | ui-ux-pro-max עודכן, banner-design | brand, design-system, design, slides, ui-styling | נטען ✓ |
| Leonxlnx/taste-skill | MIT | design-taste-frontend (עם שער בדיקה בדפדפן) | — | השער רץ ✓ |
| Egonex-AI/Understand-Anything | MIT | — | כל התוסף (9 סקילים) | צריך בנייה (`pnpm`) לפני דשבורד |
| cathrynlavery/diagram-design | MIT | diagram-design | — | בדיקת תרשים עברה ✓ |
| career-ops-hq/career-ops | MIT | — | career-ops (חיפוש עבודה, לא רלוונטי כרגע) | — |
| mvanhorn/last30days-skill | MIT | last30days | — | רץ ✓; רדיט והאקר ניוז חסומים ברשת, עובד יחד עם פיירקרול |
| anthropics/skills (document-skills) | Apache-2.0 | (כבר זמינים בחשבון כ-anthropic-skills) | docx, pdf, pptx, xlsx, mcp-builder, skill-creator ועוד 5 | — |
| calesthio/OpenMontage | AGPL-3.0 | — | 40 סקילי וידאו ותלת־ממד | ערכת הכלים המלאה (93MB) לא הועתקה: `git clone --depth 1 https://github.com/calesthio/OpenMontage.git` בעת צורך |
| hugohe3/ppt-master | MIT | ppt-master | — | **מצגת עברית מימין לשמאל נוצרה ונפתחה ✓** (`--primary-language he-IL`) |
| blader/humanizer | MIT | humanizer | — | נטען ✓ |
| coreyhaines31/marketingskills | MIT | 20 הקיימים עודכנו | 21 הנותרים | נטען ✓ |
| affaan-m/ECC | MIT | make-interfaces-feel-better, video-editing, short-video-distribution | 325 הנותרים | נטען ✓ |
| forrestchang/andrej-karpathy-skills | MIT | karpathy-guidelines | — | נטען ✓ |
| JuliusBrussee/caveman | Apache-2.0 | — | 22 סקילים. **קול "איש המערות" לא בשימוש מול דוד** (אנגלית קצוצה) | — |
| thedotmack/claude-mem | Apache-2.0 | — | — | **לא הותקן**: צריך שרת זיכרון שרץ תמיד (פורט 37777) ווים בכל פעולה; הסביבה נמחקת בין שיחות. הזיכרון שלנו כבר קבוע בקבצים (`LESSONS`, `DECISIONS`, `MY_CREATIVE_DNA`) |

תלויות פייתון של ppt-master הותקנו בקונטיינר הזה בלבד (`pip install -r .claude/skills/ppt-master/requirements.txt`); בשיחה חדשה מריצים שוב לפני מצגת.

## סבב התקנה 26.12.2026 (פלאגינים)
`claude plugin` עובד עכשיו גם בסביבת הענן. פלאגין שמותקן עם `--scope project` נרשם ב-`.claude/settings.json`.

| כלי | מקור | רישיון | איפה | הערות |
|---|---|---|---|---|
| pstack 0.15.51 | cursor/plugins | MIT | פלאגין של הפרויקט | עבודת קוד קפדנית. `/pstack:poteto-mode`, `/pstack:poteto-help`. שלבים שדורשים את Cursor מדולגים |
| Matt Pocock Skills 1.3.2 | mattpocock/skills | MIT | פלאגין של הפרויקט | 27 סקילים, למשל `grill-me`, `to-spec`, `tdd` |
| gstack 1.115.0.0 | garrytan/gstack | MIT | `~/.claude/skills/gstack`, **נמחק עם סביבת הענן** | 9 סקילי ליבה ועדכון. `gstack-doctor`: 10 תקינים, 0 תקלות. בלי דפדפן, ובלי וו בדיקת הפקודות (מקפיץ אישורים; יש לנו חסימות משלנו) |

התקנה מחדש של gstack בסביבה חדשה (צריך `git` ו-`bun` 1.4.2 ומעלה):
`git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack && cd ~/.claude/skills/gstack && ./setup --host claude --no-browser --no-destructive-guard --no-timeline-stop-hook --no-plan-tune-hooks --no-team`

## סבב התקנה 31.12.2026 (עריכת וידאו, צפייה בסרטונים, מבקר איכות)
קודם נקראו קובצי ההתקנה. ההתקנה האוטומטית של המאגר הראשון **לא הורצה**: היא מוחקת תיקיות סקילים בעלות אותו שם. במקום זה כל סקיל הועתק ידנית, ושום סקיל קיים לא נדרס. הקוד נסרק לפי תבניות (רשת, מפתחות, מחיקות), לא נקרא שורה אחר שורה.

| סקיל | מקור | רישיון | מה עושה | נבדק בענן |
|---|---|---|---|---|
| `reel-editor` | jdjf39/video-creator-skills | MIT | אדם מדבר → סרטון לאורך: חיתוך, סידור משפטים, כתוביות, עוצמה | סרטון עברי של 8 שניות ✓. מעקב פנים לא נבדק על צילום אמיתי. טשטוש פנים לא פעיל |
| `watch-video` | אותו מאגר | MIT | תמלול וגיליון תמונות מהיר | קובץ מקומי בעברית ✓. קישור מרשת לא נבדק |
| `cinetic` | אותו מאגר | MIT | סרטי תנועה ברמושן | פריים אחד רונדר ✓, סרטון מלא לא |
| `motion-director` | אותו מאגר | MIT | סיפור־לוח ותבניות לסטורי | שישה פריימים ✓, רק עם ספריית התנועה שמורה מקומית |
| `motionmaxxing` | אותו מאגר | Apache-2.0 | סרטי תנועה סביב רעיון של המותג | סרטון הדגמה של 4 שניות ✓ |
| `video-understanding` | subh05sus/video-understanding-skill | MIT | צפייה לעומק: פריימים, חיתוכים, תנועה, קול, פירוק סגנון | פירוק מלא של הפרסומת ✓, 7 בדיקות יחידה ✓ |
| `video-agent` | agamm/video-agent | MIT | הרכבת כמה קליפים מרשימת עריכה, קצב, סאונד | הרכבה, תמלול וכתוביות בעברית ✓, 29 בדיקות ✓ |
| `quality-critic` | נבנה בבית | שלנו | מדידה וביקורת של הקובץ הסופי | תופס סרטון פגום ✓, מאשר סרטון תקין ✓ |

הכלים והמודל העברי נמחקים בסוף כל שיחת ענן. מחזירים אותם ב־`bash TITAN-BUSINESS-OS/scripts/setup-video-tools.sh`.
הושארו בחוץ: המדריך לאפקטים של גרוק (מפתח בתשלום), קובץ הרצה מהודר שאי אפשר לקרוא, ומודל זיהוי פנים של 38 מ"ב.

## סקילים של הבית (נכתבו כאן)
| סקיל | תפקיד |
|---|---|
| `director` | המוח הראשי, רץ ראשון בכל בקשה |
| `art-direction` | בחירת כיוון אמנותי לכל פרויקט ויזואלי + סף איכות לאתרים, אפליקציות, צילום ופרסומות, CGI (23.11.2026) |
| `david-brand`, `premium-app`, `fast-video`, `social-content`, `money-engine`, `replica-*` | מותג, אפליקציות, וידאו, תוכן, כסף, שכפול אפליקציות |

> לבדיקה עתידית: 93 סקילים פעילים (אחרי 13.12.2026), ותיאורי כולם נטענים בכל סשן (~22 אלף תווים). ייתכן שחלקם נחתכים. ניקוי כפילויות (למשל `social` מול `social-content`, `video` מול `fast-video`) רק באישור דוד.

## לא הותקן, ולמה
| כלי | סיבה | מתי כן |
|---|---|---|
| media-use (HyperFrames) | קורא לשירותים בתשלום (HeyGen, fal, Gemini) | רק באישור תשלום מפורש |
| 33 סקילי שיווק נוספים | כפילות או לא רלוונטי (SaaS B2B, paywalls, ASO) | לפי צורך, ב-`npx skills add` |
| MakeMyClip Editor (MIT) | שרת MCP לעריכת צילום אמיתי (חיתוך שקט, כתוביות, ייצוא ל-Premiere). אין עדיין צילומים | כשדוד ישלח צילומים ראשונים |
| n8n | רישיון "Sustainable Use" (לא קוד פתוח מלא; מותר לשימוש פנימי, לא למכירה כשירות). צריך שרת שרץ תמיד; הסביבה הזו נמחקת | על המחשב של דוד או שרת זול, כשתהיה אוטומציה אמיתית |
| ComfyUI + Wan 2.2 | צריך GPU (Wan 2.2 5B: בערך 24GB VRAM). אין GPU | מחשב עם כרטיס מסך חזק |

## הצעות לכלים טובים יותר שלא היו ברשימה
- **Canva** (כבר מחובר): תמונות ריאליסטיות + create-video גנרטיבי. צורך ממכסת ה-AI, רק באישור.
- **FluidSynth + FluidR3_GM**: כלים מוקלטים אמיתיים למוזיקה, חינם, הותקן.
- **Firecrawl** (מחובר): מחקר שוק עם מקורות אמיתיים.
