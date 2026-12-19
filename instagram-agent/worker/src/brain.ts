import type { EventRow, Settings } from "./db";

export const INTENTS = [
  "price", "booking", "haircut_question", "compliment", "story_reaction",
  "location_hours", "complaint", "spam", "other",
] as const;
export type Intent = (typeof INTENTS)[number];

export interface BrainOutput {
  intent: Intent;
  reply: string;
  private_message?: string;
  needs_human: boolean;
  reason?: string;
  confidence?: number;
}

/** JSON schema handed to Ollama's structured output (`format`). */
export const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: [...INTENTS] },
    reply: { type: "string" },
    private_message: { type: "string" },
    needs_human: { type: "boolean" },
    reason: { type: "string" },
    confidence: { type: "number" },
  },
  required: ["intent", "reply", "needs_human", "confidence"],
};

export interface Example { kind: string; incoming: string; reply: string }

const KIND_HE: Record<string, string> = {
  comment: "תגובה פומבית על פוסט או רילס שלך",
  dm: "הודעה פרטית בדיירקט",
  story_reply: "תגובה לסטורי שלך (נשלחה אליך בדיירקט)",
  story_mention: "מישהו תייג אותך בסטורי שלו",
};

export function priceBlock(s: Settings): string {
  if (!s.prices.length) return "אין מחירון מוגדר. אסור לציין שום מחיר. אם שואלים על מחיר: needs_human=true.";
  return s.prices.map((p) => `- ${p.name}: ${p.price}${p.duration ? ` (${p.duration})` : ""}${p.note ? ` — ${p.note}` : ""}`).join("\n");
}

export function buildMessages(ev: Pick<EventRow, "kind" | "text" | "from_username" | "media_caption" | "media_type">, s: Settings, examples: Example[]) {
  const system = [
    "אתה עונה בשמו של ספר גברים עצמאי באינסטגרם. אתה כותב בדיוק כמו שהוא היה כותב בעצמו.",
    "",
    "## איך הוא מדבר",
    s.persona,
    "",
    "## מה אסור",
    s.avoid,
    "",
    "## סוגי תספורות (ידע שמותר להסביר)",
    s.services,
    "",
    "## מחירון — המקור היחיד למחירים",
    priceBlock(s),
    "",
    "## איך קובעים תור",
    s.booking || "אין עדיין מערכת תורים. אל תציע שעה או יום. אפשר לבקש מהפונה לכתוב באיזה יום נוח לו, ודוד יחזור אליו.",
    "",
    "## מיקום ושעות",
    s.location ? `מיקום: ${s.location}` : "אין עדיין כתובת. אל תמציא כתובת או שם מספרה.",
    s.hours ? `שעות כלליות: ${s.hours}` : "אין שעות מוגדרות. אל תמציא שעות.",
    "",
    "## חוקים",
    "1. אל תמציא מחיר, הנחה, שעה פנויה, יום פנוי, כתובת או הבטחה. רק מה שכתוב למעלה.",
    "2. שאלה שאין לך עליה תשובה מהמידע למעלה, תלונה, או משהו רגיש — needs_human=true, ותכתוב טיוטה קצרה ובטוחה.",
    "3. תגובה פומבית: משפט אחד קצר (עד 150 תווים). הודעה פרטית: עד 3 משפטים קצרים.",
    "4. מתעניין (מחיר/תור) — עונים ישר ומובילים לצעד הבא: לקבוע.",
    "5. בתגובה פומבית לשאלת מחיר: תשובה קצרה בפומבי, ואת הפירוט ב-private_message (הודעה פרטית אחת).",
    "6. ספאם, בוטים או קישורים חשודים: intent=spam ו-reply ריק.",
    "7. פנייה בלשון נקבה — עונים בלשון נקבה. אחרת לשון זכר.",
    "8. עברית טבעית בלבד. בלי חתימה, בלי 'צוות', בלי ניסוחים של מוקד.",
    s.disclose ? "9. בהודעה פרטית ראשונה ציין בקצרה שזה העוזר של דוד." : "",
    "",
    "החזר JSON בלבד לפי הסכמה: intent, reply, private_message (אם צריך), needs_human, reason (בעברית, קצר), confidence (0 עד 1).",
  ].filter((l) => l !== "").join("\n");

  const msgs: { role: "system" | "user" | "assistant"; content: string }[] = [{ role: "system", content: system }];
  for (const ex of examples.slice(0, 6)) {
    msgs.push({ role: "user", content: `סוג: ${KIND_HE[ex.kind] || ex.kind}\nהטקסט: ${ex.incoming}` });
    msgs.push({ role: "assistant", content: JSON.stringify({ intent: "other", reply: ex.reply, needs_human: false, confidence: 0.9 }) });
  }
  const ctx = [
    `סוג: ${KIND_HE[ev.kind] || ev.kind}`,
    ev.from_username ? `מאת: @${ev.from_username}` : "",
    ev.media_caption ? `הכיתוב של הפוסט: ${ev.media_caption}` : "",
    ev.media_type ? `סוג התוכן: ${ev.media_type === "REELS" ? "רילס" : ev.media_type}` : "",
    ev.kind === "story_mention" && !ev.text ? "הטקסט: (תייג אותך בסטורי, בלי טקסט)" : `הטקסט: ${ev.text || ""}`,
  ].filter(Boolean).join("\n");
  msgs.push({ role: "user", content: ctx });
  return msgs;
}

// ---------- guardrails ----------
const CURRENCY = /(₪|ש["״']?ח|שקל|שקלים|nis)/i;

function allowedNumbers(s: Settings, incoming: string): Set<string> {
  const set = new Set<string>();
  const add = (t?: string) => (t || "").match(/\d+(?:[.,]\d+)?/g)?.forEach((n) => set.add(n.replace(",", ".")));
  for (const p of s.prices) { add(p.price); add(p.duration); add(p.note); add(p.name); }
  add(s.hours); add(s.booking); add(s.location); add(incoming);
  return set;
}

export function utf8Bytes(t: string) { return new TextEncoder().encode(t).length; }

export interface GuardResult { flags: string[]; reply: string; privateMessage: string }

export function guard(out: BrainOutput, s: Settings, ev: Pick<EventRow, "kind" | "text">): GuardResult {
  const flags: string[] = [];
  const clean = (t?: string) => (t || "").replace(/\s+\n/g, "\n").replace(/!{2,}/g, "!").replace(/^["'\s]+|["'\s]+$/g, "").trim();
  const reply = clean(out.reply);
  const pm = ev.kind === "comment" ? clean(out.private_message) : "";
  const all = reply + "\n" + pm;
  const allowed = allowedNumbers(s, ev.text || "");

  if (out.intent !== "spam" && !reply) flags.push("ריק");
  const nums = all.match(/\d+(?:[.,]\d+)?/g) || [];
  const strange = nums.filter((n) => !allowed.has(n.replace(",", ".")) && (Number(n.replace(",", ".")) >= 20 || CURRENCY.test(all)));
  if (strange.length) flags.push("מספר שלא מופיע במחירון");
  if (CURRENCY.test(all) && !s.prices.length) flags.push("מחיר בלי מחירון");
  if (/\b\d{1,2}:\d{2}\b/.test(all) || /(יש לי מקום|מקום פנוי|תור פנוי|אני פנוי|פנוי מחר|פנוי היום|שמרתי לך)/.test(all)) flags.push("הבטחת זמינות");
  if (!s.location && /(רחוב|רח['׳]|כתובת[: ]+\S)/.test(all)) flags.push("כתובת שלא הוגדרה");
  if (/(הנחה|מבצע|בחינם|חינם|1\+1)/.test(all) && !/(הנחה|מבצע|חינם)/.test(s.prices.map((p) => p.note || "").join(" ") + s.persona)) flags.push("הנחה שלא הוגדרה");
  const latin = (all.match(/[a-z]/gi) || []).length, heb = (all.match(/[\u0590-\u05FF]/g) || []).length;
  if (reply && latin > heb) flags.push("לא בעברית");
  if (ev.kind === "comment" && reply.length > 300) flags.push("ארוך מדי לתגובה");
  if (utf8Bytes(reply) > 1000 || utf8Bytes(pm) > 1000) flags.push("ארוך מהמותר באינסטגרם");
  if (out.intent === "complaint") flags.push("תלונה");
  if (out.needs_human) flags.push("המוח ביקש בדיקה");
  if ((out.confidence ?? 0) < 0.6) flags.push("ביטחון נמוך");
  return { flags, reply, privateMessage: pm };
}

/** Pull a JSON object out of a model answer (handles ```json fences and stray text). */
export function parseBrainJson(text: string): BrainOutput | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const intent = (INTENTS as readonly string[]).includes(j.intent) ? j.intent : "other";
    return {
      intent, reply: String(j.reply ?? ""), private_message: j.private_message ? String(j.private_message) : undefined,
      needs_human: Boolean(j.needs_human), reason: j.reason ? String(j.reason) : undefined,
      confidence: typeof j.confidence === "number" ? j.confidence : Number(j.confidence) || 0,
    };
  } catch { return null; }
}
