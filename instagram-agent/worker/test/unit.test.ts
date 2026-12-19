import { describe, it, expect } from "vitest";
import { verifyMetaSignature, hmacHex, encrypt, decrypt, b64, makeSession, checkSession } from "../src/crypto";
import { parseWebhook, parseConversationMessages, parseMediaComments } from "../src/ingest";
import { guard, parseBrainJson, buildMessages } from "../src/brain";
import { DEFAULT_SETTINGS, type Settings } from "../src/db";

const KEY = b64(new Uint8Array(32).fill(7));
const S: Settings = { ...DEFAULT_SETTINGS, prices: [{ name: "תספורת", price: "80 ₪", duration: "40 דק׳" }, { name: "תספורת + זקן", price: "110 ₪" }] };

describe("crypto", () => {
  it("verifies Meta signatures and rejects tampering", async () => {
    const body = new TextEncoder().encode('{"object":"instagram"}');
    const sig = "sha256=" + (await hmacHex("appsecret", body));
    expect(await verifyMetaSignature("appsecret", body, sig)).toBe(true);
    expect(await verifyMetaSignature("other", body, sig)).toBe(false);
    expect(await verifyMetaSignature("appsecret", new TextEncoder().encode("{}"), sig)).toBe(false);
    expect(await verifyMetaSignature("appsecret", body, null)).toBe(false);
  });
  it("encrypts tokens at rest", async () => {
    const box = await encrypt(KEY, "IGAAsecret");
    expect(box).not.toContain("IGAAsecret");
    expect(await decrypt(KEY, box)).toBe("IGAAsecret");
  });
  it("signs sessions", async () => {
    const s = await makeSession("admin");
    expect(await checkSession("admin", s)).toBe(true);
    expect(await checkSession("x", s)).toBe(false);
    expect(await checkSession("admin", "1." + s.split(".")[1])).toBe(false);
  });
});

describe("webhook parsing (Instagram Login payloads)", () => {
  const me = "17841400000000001";
  it("comment via changes[]", () => {
    const ev = parseWebhook({ object: "instagram", entry: [{ id: me, time: 1766150000, changes: [{ field: "comments", value: { id: "c1", from: { id: "u1", username: "yossi" }, text: "כמה עולה?", media: { id: "m1", media_product_type: "REELS" } } }] }] });
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ ext_id: "c:c1", kind: "comment", from_username: "yossi", media_type: "REELS" });
  });
  it("comment in flat entry shape + own comment skipped", () => {
    const ev = parseWebhook({ object: "instagram", entry: [
      { id: me, time: 1, field: "comments", value: { id: "c2", from: { id: "u2", username: "a" }, text: "🔥", media: { id: "m" } } },
      { id: me, time: 1, changes: [{ field: "comments", value: { id: "c3", from: { id: me, username: "david" }, text: "תודה" } }] },
    ] });
    expect(ev.map((e) => e.ext_id)).toEqual(["c:c2"]);
  });
  it("DM, story reply, story mention; echoes and deletions dropped", () => {
    const msg = (m: any, sender = "u9") => ({ sender: { id: sender }, recipient: { id: me }, timestamp: 1766150000000, message: m });
    const ev = parseWebhook({ object: "instagram", entry: [{ id: me, time: 1, messaging: [
      msg({ mid: "a", text: "היי" }),
      msg({ mid: "b", text: "וואו איזה פייד", reply_to: { story: { url: "https://cdn/s.jpg", id: "s1" } } }),
      msg({ mid: "c", attachments: [{ type: "story_mention", payload: { url: "https://cdn/m.jpg" } }] }),
      msg({ mid: "d", text: "echo", is_echo: true }, me),
      msg({ mid: "e", is_deleted: true }),
    ] }] });
    expect(ev.map((e) => [e.ext_id, e.kind])).toEqual([["m:a", "dm"], ["m:b", "story_reply"], ["m:c", "story_mention"]]);
    expect(ev[1].story_url).toBe("https://cdn/s.jpg");
  });
  it("ignores non-instagram objects", () => {
    expect(parseWebhook({ object: "page", entry: [] })).toEqual([]);
  });
  it("polled conversations and comments", () => {
    const conv = { data: [{ id: "cv", messages: { data: [
      { id: "x1", created_time: "2026-12-19T10:00:00+0000", from: { id: "u1", username: "dani" }, message: "יש תור מחר?" },
      { id: "x2", created_time: "2026-12-19T10:01:00+0000", from: { id: me }, message: "בטח" },
      { id: "x3", created_time: "2026-12-19T10:02:00+0000", from: { id: "u1" }, message: "😍", story: { reply_to: { link: "https://cdn/x", id: "s" } } },
    ] } }] };
    const ev = parseConversationMessages(conv, me);
    expect(ev.map((e) => e.kind)).toEqual(["dm", "story_reply"]);
    expect(ev[0].received_at).toBe(Date.parse("2026-12-19T10:00:00Z"));
    const cm = parseMediaComments({ id: "m1", caption: "פייד", media_product_type: "REELS" }, { data: [{ id: "k1", text: "מחיר?", timestamp: "2026-12-19T10:00:00+0000", username: "rami", from: { id: "u5", username: "rami" } }, { id: "k2", text: "תודה", username: "david_barber" }] }, me, "david_barber");
    expect(cm.map((c) => c.ext_id)).toEqual(["c:k1"]);
  });
});

describe("guardrails: never invent prices or availability", () => {
  const ev = { kind: "dm", text: "כמה עולה תספורת?" };
  const ok = (reply: string, extra: any = {}) => guard({ intent: "price", reply, needs_human: false, confidence: 0.9, ...extra }, S, ev);
  it("passes a price from the list", () => expect(ok("80 ₪ אחי, כולל שטיפה. מתי נוח לך?").flags).toEqual([]));
  it("flags an invented price", () => expect(ok("70 שקל בלבד").flags).toContain("מספר שלא מופיע במחירון"));
  it("flags any price when no price list", () => {
    expect(guard({ intent: "price", reply: "100 ₪", needs_human: false, confidence: 0.9 }, DEFAULT_SETTINGS, ev).flags).toContain("מחיר בלי מחירון");
  });
  it("flags promised availability", () => {
    expect(ok("יש לי מקום מחר ב-16:30").flags).toContain("הבטחת זמינות");
    expect(ok("אני פנוי היום, בוא").flags).toContain("הבטחת זמינות");
  });
  it("flags invented address, discount, english, complaint, low confidence", () => {
    expect(ok("רחוב הרצל 5").flags).toContain("כתובת שלא הוגדרה");
    expect(ok("יש מבצע השבוע").flags).toContain("הנחה שלא הוגדרה");
    expect(ok("Sure bro see you tomorrow").flags).toContain("לא בעברית");
    expect(ok("סליחה על זה", { intent: "complaint" }).flags).toContain("תלונה");
    expect(ok("סבבה", { confidence: 0.3 }).flags).toContain("ביטחון נמוך");
  });
  it("comment length and DM byte limit", () => {
    expect(guard({ intent: "other", reply: "א".repeat(301), needs_human: false, confidence: 1 }, S, { kind: "comment", text: "" }).flags).toContain("ארוך מדי לתגובה");
    expect(guard({ intent: "other", reply: "א".repeat(501), needs_human: false, confidence: 1 }, S, ev).flags).toContain("ארוך מהמותר באינסטגרם");
  });
  it("private message only kept for comments", () => {
    expect(guard({ intent: "price", reply: "שלחתי לך בפרטי", private_message: "80 ₪", needs_human: false, confidence: 1 }, S, { kind: "comment", text: "" }).privateMessage).toBe("80 ₪");
    expect(ok("80 ₪", { private_message: "x" }).privateMessage).toBe("");
  });
});

describe("brain prompt + output parsing", () => {
  it("includes prices, forbids inventing, and adds approved examples", () => {
    const m = buildMessages({ kind: "comment", text: "כמה?", from_username: "y", media_caption: "פייד", media_type: "REELS" }, S, [{ kind: "comment", incoming: "אש", reply: "תודה אחי" }]);
    expect(m[0].content).toContain("תספורת + זקן: 110 ₪");
    expect(m[0].content).toContain("אל תמציא");
    expect(m).toHaveLength(4);
    expect(m[3].content).toContain("רילס");
  });
  it("without a price list tells the model to hand over", () => {
    expect(buildMessages({ kind: "dm", text: "", from_username: null, media_caption: null, media_type: null }, DEFAULT_SETTINGS, [])[0].content).toContain("אין מחירון מוגדר");
  });
  it("parses fenced json and rejects garbage", () => {
    expect(parseBrainJson('```json\n{"intent":"price","reply":"80 ₪","needs_human":false,"confidence":0.8}\n```')?.reply).toBe("80 ₪");
    expect(parseBrainJson("לא יודע")).toBeNull();
    expect(parseBrainJson('{"intent":"weird","reply":"x","needs_human":false,"confidence":"0.7"}')).toMatchObject({ intent: "other", confidence: 0.7 });
  });
});
