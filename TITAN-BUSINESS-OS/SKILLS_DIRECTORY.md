# ספריית הסקילים והכלים

כל הסקילים יושבים ב-`.claude/skills/` (בתוך הפרויקט, נשמרים ב-GitHub). נבדקו: מקור רשמי, פעילות, רישיון, כפילות, סיכון.
בדיקת סביבה (22.11.2026): ענן Linux, 4 מעבדים, 15GB זיכרון, 56GB דיסק, **בלי GPU**. Node 22, Python 3.13, ffmpeg, Chromium, Docker (לא רץ).

## הותקן ונבדק בפועל
| כלי | מקור | רישיון | מה הותקן | בדיקה |
|---|---|---|---|---|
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

## סקילים של הבית (נכתבו כאן)
| סקיל | תפקיד |
|---|---|
| `director` | המוח הראשי, רץ ראשון בכל בקשה |
| `art-direction` | בחירת כיוון אמנותי לכל פרויקט ויזואלי + סף איכות לאתרים, אפליקציות, צילום ופרסומות, CGI (23.11.2026) |
| `david-brand`, `premium-app`, `fast-video`, `social-content`, `money-engine`, `replica-*` | מותג, אפליקציות, וידאו, תוכן, כסף, שכפול אפליקציות |

> לבדיקה עתידית: 76 סקילים, ותיאורי כולם נטענים בכל סשן (~22 אלף תווים). ייתכן שחלקם נחתכים. ניקוי כפילויות (למשל `social` מול `social-content`, `video` מול `fast-video`) רק באישור דוד.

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

## הרחבות (פלאגינים) — הותקנו 10.12.2026
כל 30 הכלים מהרשימה של דוד מותקנים ברמת הפרויקט (`.claude/settings.json`). כלים שלא מתפרסמים כהרחבה נארזו מקומית ב-`.claude/titan-plugins/`.
**בכל סביבה חדשה** סקריפט ההפעלה של הסביבה מריץ `.claude/titan-plugins/install.sh`, שמתקין הכל מחדש ושומר על מצב דלוק/כבוי. נבדק בתיקיית הגדרות ריקה: 31/31 הותקנו, הדלוקים נטענים, הכבויים לא.
להדליק או לכבות: `claude plugin enable|disable <שם> --scope project` (דוד רק אומר "תפעיל את X").

### דלוק (כ־11 אלף טוקנים קבועים בכל שיחה, נמדד ב-`claude plugin details`)
| הרחבה | מה נותן | עלות קבועה |
|---|---|---|
| superpowers@superpowers-dev | שיטת העבודה לבנייה (15 סקילים, כולל בקשת בדיקת קוד, סגירת ענף, worktrees) | ~850 |
| andrej-karpathy-skills@karpathy-skills | 4 כללי עבודה: לחשוב לפני קוד, פשטות, שינוי כירורגי, מטרה ניתנת לבדיקה | ~100 |
| taste-skill@taste-skill | טעם עיצובי לממשקים | ~330 |
| diagram-design@diagram-design | דיאגרמות עריכתיות + ייבוא ממרמייד/אקסקלידרו | ~720 |
| humanizer@humanizer | הסרת סימני בינה מלאכותית מטקסט (בנוי לאנגלית) | ~120 |
| last30days@last30days-skill | מחקר טרנדים 30 יום (רדיט, יוטיוב ועוד). מפתחות אופציונליים בלבד | ~40 |
| ppt-master@ppt-master | מצגות פאוורפוינט אמיתיות | ~210 |
| marketing-skills@marketingskills | כל 53 סקילי השיווק, גרסה עדכנית (2.4) | ~6,950 |
| ui-ux-pro-max@ui-ux-pro-max-skill | מותג, באנרים, מצגות, מערכת עיצוב | ~1,070 |
| hyperframes@hyperframes | פיגמה, מדיה, מצגת-וידאו, המרה מרמושן | ~1,000 |

הסקילים הישנים ב-`.claude/skills/` נשארו (שמות כמו `copywriting` ממשיכים לעבוד); ההרחבות מוסיפות גרסה עדכנית בשם עם קידומת (`marketing-skills:copywriting`).

### מותקן וכבוי — ולמה
| הרחבה | למה כבוי |
|---|---|
| mattpocock-skills, agent-skills (אדי אוסמני), gstack, gsd-core, bmad-method, ecc | שיטות תכנון מתחרות ל-superpowers. ecc לבד = 427 סקילים, 72 סוכנים ו-8 קרסים |
| caveman, ponytail, i-have-adhd | משנים את סגנון התשובה (קייבמן כותב בשפה שבורה) — סותר את כללי התקשורת עם דוד |
| claude-mem | זיכרון במסד נתונים מקומי שנמחק בכל איפוס סביבה; הזיכרון שלנו = `LESSONS.md` |
| understand-anything, graphify, archify | מפות קוד ודיאגרמות, חופפים ל-diagram-design |
| impeccable, document-skills, example-skills | כפולים לסקילים שכבר פעילים (בפרויקט או בהרחבת anthropic-skills) |
| headroom-skill | למפתחים שבונים אפליקציות בינה מלאכותית; המתווך עצמו לא ניתן להפעלה בסביבת ענן |
| career-ops | חיפוש עבודה, לא רלוונטי |
| agent-reach | דורש כניסה לחשבונות הרשתות; last30days ופיירקרול מכסים |
| openmontage | מפעיל לפי דרישה (מוריד את המערכת, 165MB, רישיון AGPL); חופף להייפרפריימס ורמושן |
| rea | הנדסה הפוכה של תוכנות דרך שרת חיבור; רק לתוכנה שבבעלותנו או ברשות |

הערות: gsd-core המקורי (gsd-build) הועבר ל-open-gsd/gsd-core, וההרחבה הרשמית שלו שבורה (מצביעה על ענף שלא קיים) — לכן הותקן עם המתקין הרשמי ונארז מקומית. bmad-method v7 נארז מתיקיית `skills/` של המאגר.
