import type { Env } from "./env";
import { decrypt, encrypt, randomToken } from "./crypto";
import type { KeywordRule } from "./keywords";

export async function kvGet(env: Env, key: string): Promise<string | null> {
  const r = await env.DB.prepare("SELECT value FROM kv WHERE key=?").bind(key).first<{ value: string }>();
  return r ? r.value : null;
}
export async function kvSet(env: Env, key: string, value: string): Promise<void> {
  await env.DB.prepare("INSERT INTO kv(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key, value).run();
}
export async function kvDel(env: Env, key: string): Promise<void> {
  await env.DB.prepare("DELETE FROM kv WHERE key=?").bind(key).run();
}
export async function kvJson<T>(env: Env, key: string, fallback: T): Promise<T> {
  const v = await kvGet(env, key);
  if (!v) return fallback;
  try { return JSON.parse(v) as T; } catch { return fallback; }
}
export async function kvSecretGet(env: Env, key: string): Promise<string | null> {
  const v = await kvGet(env, key);
  return v ? decrypt(env.ENCRYPTION_KEY, v) : null;
}
export async function kvSecretSet(env: Env, key: string, value: string): Promise<void> {
  await kvSet(env, key, await encrypt(env.ENCRYPTION_KEY, value));
}
/** Generated once, stable: webhook verify token + bridge token */
export async function ensureToken(env: Env, key: string): Promise<string> {
  const v = await kvGet(env, key);
  if (v) return v;
  const t = randomToken(24);
  await kvSet(env, key, t);
  return t;
}

export type Mode = "paused" | "manual" | "auto";
export interface PriceItem { name: string; price: string; duration?: string; note?: string }
export interface Settings {
  mode: Mode;
  channels: { comments: boolean; dms: boolean; stories: boolean };
  privateReplyOnLead: boolean;     // comment asking price → short public reply + one private DM
  disclose: boolean;               // say it's an assistant in the first DM
  persona: string;                 // how David talks
  avoid: string;                   // what never to say
  services: string;                // haircut types explained
  prices: PriceItem[];
  booking: string;                 // how to book (link / "send a DM with a day")
  location: string;                // empty until he has a shop
  hours: string;                   // general hours text (no live availability)
  model: string;                   // ollama model name
  keywords: KeywordRule[];         // comment a code word → private message → AI keeps the chat going
}

export const DEFAULT_SETTINGS: Settings = {
  mode: "manual",
  channels: { comments: true, dms: true, stories: true },
  privateReplyOnLead: true,
  disclose: false,
  persona:
    "אני דוד, ספר גברים צעיר. מדבר קצר, בטוח, חם ואמיתי — כמו בהודעה לחבר, לא כמו מוקד שירות. " +
    "לשון זכר כשפונים לגבר. סלנג ישראלי טבעי במידה (אחי, סבבה, בכיף, יאללה), בלי להגזים. " +
    "משפט או שניים. לכל היותר אימוג'י אחד, ובלי סימני קריאה כפולים. " +
    "כשמישהו מתעניין — עונה ישר ומוביל לצעד הבא: לקבוע תור.",
  avoid:
    "לא 'שלום רב', לא 'נשמח לעזור', לא 'פנייתך חשובה לנו'. לא מבטיח הנחות. לא ממציא מחירים, שעות פנויות או כתובת. " +
    "לא נכנס לוויכוח. לא מדבר על ספרים אחרים.",
  services:
    "פייד (Fade) — מעבר הדרגתי מקצר מאוד בצדדים לארוך יותר למעלה; לואו, מיד או היי לפי הגובה.\n" +
    "טייפר — מעבר עדין יותר מפייד, רק בקו העורף ומעל האוזניים; נראה נקי ומבוגר.\n" +
    "קרופ טקסטורה — עליון קצר עם טקסטורה ופוני קדימה; קל לתחזוקה.\n" +
    "קרטן (וילון) — שיער באורך בינוני שמתחלק באמצע ונופל לצדדים.\n" +
    "סליק בק — עליון ארוך מסורק אחורה, צדדים קצרים או טייפר.\n" +
    "מאלט מודרני — קצר מלפנים ובצדדים, אורך בעורף; בגרסה עדינה ועכשווית.\n" +
    "זקן — עיצוב קווים, קיצור ודירוג, כולל קו לחי וצוואר.",
  prices: [],
  booking: "",
  location: "",
  hours: "",
  model: "gemma3:12b",
  keywords: [],
};

export async function getSettings(env: Env): Promise<Settings> {
  const s = await kvJson<Partial<Settings>>(env, "settings", {});
  return { ...DEFAULT_SETTINGS, ...s, channels: { ...DEFAULT_SETTINGS.channels, ...(s.channels || {}) } };
}
export async function saveSettings(env: Env, patch: Partial<Settings>): Promise<Settings> {
  const cur = await getSettings(env);
  const next: Settings = { ...cur, ...patch, channels: { ...cur.channels, ...(patch.channels || {}) } };
  if (!["paused", "manual", "auto"].includes(next.mode)) next.mode = "manual";
  next.prices = (next.prices || []).filter((p) => p && p.name && p.price).slice(0, 40);
  next.keywords = (next.keywords || []).filter((k) => k && k.word && k.message).slice(0, 30);
  await kvSet(env, "settings", JSON.stringify(next));
  return next;
}

export interface EventRow {
  id: number; ext_id: string; kind: string; source: string;
  from_id: string | null; from_username: string | null; text: string | null;
  media_id: string | null; media_caption: string | null; media_type: string | null; story_url: string | null;
  received_at: number; status: string; claimed_at: number | null;
  draft: string | null; private_draft: string | null; intent: string | null; confidence: number | null; flags: string | null;
  final_text: string | null; sent_at: number | null; error: string | null; is_test: number; dm_id?: string | null;
}
