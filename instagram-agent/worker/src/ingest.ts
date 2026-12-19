import type { Env } from "./env";
import { getSettings, kvGet } from "./db";
import { matchKeyword } from "./keywords";

export type Kind = "comment" | "dm" | "story_reply" | "story_mention";
export interface Incoming {
  ext_id: string; kind: Kind; source: "webhook" | "poll" | "test";
  from_id?: string; from_username?: string; text?: string;
  media_id?: string; media_type?: string; media_caption?: string; story_url?: string;
  received_at: number;
}

function ms(t: any): number {
  if (t == null) return Date.now();
  if (typeof t === "number") return t < 1e12 ? t * 1000 : t;
  const n = Date.parse(String(t).replace(/\+0000$/, "Z"));
  return Number.isFinite(n) ? n : Date.now();
}

/** Instagram Login webhook payload → normalized events (own messages, echoes and deletions are dropped). */
export function parseWebhook(body: any, ownId?: string): Incoming[] {
  const out: Incoming[] = [];
  const bodies = Array.isArray(body) ? body : [body];
  for (const b of bodies) {
    if (!b || b.object !== "instagram") continue;
    for (const entry of b.entry || []) {
      const me = String(entry.id || ownId || "");
      const changes = entry.changes || (entry.field ? [{ field: entry.field, value: entry.value }] : []);
      for (const ch of changes) {
        if (ch.field !== "comments" && ch.field !== "live_comments") continue;
        const v = ch.value || {};
        const id = String(v.id || v.comment_id || "");
        const fromId = v.from?.id ? String(v.from.id) : undefined;
        if (!id || (fromId && (fromId === me || fromId === ownId))) continue;
        out.push({
          ext_id: "c:" + id, kind: "comment", source: "webhook",
          from_id: fromId, from_username: v.from?.username, text: v.text || "",
          media_id: v.media?.id, media_type: v.media?.media_product_type,
          received_at: ms(entry.time),
        });
      }
      for (const m of entry.messaging || []) {
        const msg = m.message;
        if (!msg || !msg.mid) continue;
        if (msg.is_echo || msg.is_deleted || msg.is_self) continue;
        const sender = String(m.sender?.id || "");
        if (!sender || sender === me || sender === ownId) continue;
        const atts: any[] = msg.attachments || [];
        const mention = atts.find((a) => a?.type === "story_mention");
        const storyReply = msg.reply_to?.story;
        out.push({
          ext_id: "m:" + msg.mid,
          kind: storyReply ? "story_reply" : mention ? "story_mention" : "dm",
          source: "webhook", from_id: sender, text: msg.text || "",
          story_url: storyReply?.url || mention?.payload?.url,
          received_at: ms(m.timestamp),
        });
      }
    }
  }
  return out;
}

/** Messages from GET /me/conversations?fields=messages{...}  → normalized events */
export function parseConversationMessages(convs: any, ownId: string): Incoming[] {
  const out: Incoming[] = [];
  for (const c of convs?.data || []) {
    for (const m of c.messages?.data || []) {
      const fromId = String(m.from?.id || "");
      if (!m.id || !fromId || fromId === ownId) continue;
      const atts: any[] = m.attachments?.data || [];
      const story = m.story || {};
      const isReply = !!story.reply_to;
      const isMention = !!story.mention || atts.some((a) => a?.type === "story_mention");
      out.push({
        ext_id: "m:" + m.id,
        kind: isReply ? "story_reply" : isMention ? "story_mention" : "dm",
        source: "poll", from_id: fromId, from_username: m.from?.username, text: m.message || "",
        story_url: story.reply_to?.link || story.mention?.link,
        received_at: ms(m.created_time),
      });
    }
  }
  return out;
}

export function parseMediaComments(media: any, comments: any, ownId: string, ownUsername?: string): Incoming[] {
  const out: Incoming[] = [];
  for (const c of comments?.data || []) {
    const fromId = c.from?.id ? String(c.from.id) : undefined;
    if (!c.id || fromId === ownId || (ownUsername && c.username === ownUsername)) continue;
    out.push({
      ext_id: "c:" + c.id, kind: "comment", source: "poll",
      from_id: fromId, from_username: c.from?.username || c.username, text: c.text || "",
      media_id: media.id, media_type: media.media_product_type || media.media_type,
      media_caption: (media.caption || "").slice(0, 300), received_at: ms(c.timestamp),
    });
  }
  return out;
}

const CHANNEL: Record<Kind, "comments" | "dms" | "stories"> = {
  comment: "comments", dm: "dms", story_reply: "stories", story_mention: "stories",
};

/** Insert new events (dedupe on ext_id). Backlog from before the connection is ignored. Returns count inserted. */
export async function storeEvents(env: Env, items: Incoming[]): Promise<number> {
  if (!items.length) return 0;
  const s = await getSettings(env);
  const since = Number((await kvGet(env, "connected_at")) || 0) - 5 * 60e3;
  let n = 0;
  for (const it of items) {
    if (it.source !== "test" && it.received_at < since) continue;
    const enabled = s.channels[CHANNEL[it.kind]];
    const kw = it.kind === "comment" ? matchKeyword(it.text || "", s.keywords) : null;
    const status = kw ? "keyword" : enabled ? "thinking" : "skipped";
    const r = await env.DB.prepare(
      `INSERT OR IGNORE INTO events(ext_id,kind,source,from_id,from_username,text,media_id,media_caption,media_type,story_url,received_at,status,is_test,intent,draft,private_draft)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(
      it.ext_id, it.kind, it.source, it.from_id ?? null, it.from_username ?? null, it.text ?? "",
      it.media_id ?? null, it.media_caption ?? null, it.media_type ?? null, it.story_url ?? null,
      it.received_at, status, it.source === "test" ? 1 : 0,
      kw ? "keyword:" + kw.word : null, kw ? kw.reply || "שלחתי לך בפרטי" : null, kw ? kw.message : null
    ).run();
    n += r.meta.changes || 0;
  }
  return n;
}
