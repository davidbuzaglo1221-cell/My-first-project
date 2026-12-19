import type { Env } from "./env";
import { getSettings, kvGet, kvSet, type EventRow, type Settings } from "./db";
import { buildMessages, guard, parseBrainJson, OUTPUT_SCHEMA, type BrainOutput, type Example } from "./brain";
import { privateReply, replyToComment, sendDm, graph } from "./meta";
import { parseConversationMessages, parseMediaComments, storeEvents } from "./ingest";

const DAY = 864e5;

async function examplesFor(env: Env, kind: string): Promise<Example[]> {
  const group = kind === "comment" ? ["comment"] : ["dm", "story_reply", "story_mention"];
  const r = await env.DB.prepare(
    `SELECT kind,incoming,reply FROM examples WHERE kind IN (${group.map(() => "?").join(",")}) ORDER BY edited DESC, id DESC LIMIT 6`
  ).bind(...group).all<Example>();
  return r.results || [];
}

/** Bridge (Ollama on David's computer) asks for the next job. Claims it for 2 minutes. */
export async function claimJob(env: Env) {
  await kvSet(env, "bridge_last_seen", String(Date.now()));
  const now = Date.now();
  const ev = await env.DB.prepare(
    `UPDATE events SET claimed_at=? WHERE id=(SELECT id FROM events WHERE status='thinking' AND (claimed_at IS NULL OR claimed_at<?) ORDER BY received_at LIMIT 1) RETURNING *`
  ).bind(now, now - 120e3).first<EventRow>();
  if (!ev) return null;
  const s = await getSettings(env);
  return {
    id: ev.id,
    model: s.model,
    messages: buildMessages(ev, s, await examplesFor(env, ev.kind)),
    schema: OUTPUT_SCHEMA,
    image_url: ev.kind === "story_reply" || ev.kind === "story_mention" ? ev.story_url : null,
  };
}

export async function messagingWindowOpen(ev: EventRow) {
  if (ev.kind === "comment") return Date.now() - ev.received_at < 7 * DAY; // private reply / public reply
  return Date.now() - ev.received_at < DAY; // standard 24h messaging window
}

/** Bridge returns the model answer → guardrails → auto-send or queue for David. */
export async function acceptResult(env: Env, id: number, raw: string | BrainOutput, modelName?: string) {
  const ev = await env.DB.prepare("SELECT * FROM events WHERE id=?").bind(id).first<EventRow>();
  if (!ev || ev.status !== "thinking") return { ok: false, error: "not thinking" };
  const out = typeof raw === "string" ? parseBrainJson(raw) : raw;
  if (modelName) await kvSet(env, "bridge_model", modelName);
  const s = await getSettings(env);
  if (!out) {
    await env.DB.prepare("UPDATE events SET status='pending', flags=?, draft='' WHERE id=?").bind(JSON.stringify(["המוח לא החזיר תשובה תקינה"]), id).run();
    return { ok: true, status: "pending" };
  }
  if (out.intent === "spam") {
    await env.DB.prepare("UPDATE events SET status='skipped', intent='spam', flags=? WHERE id=?").bind(JSON.stringify(["ספאם"]), id).run();
    return { ok: true, status: "skipped" };
  }
  const g = guard(out, s, ev);
  if (out.reason) g.flags.length && g.flags.push("נימוק: " + out.reason);
  await env.DB.prepare("UPDATE events SET draft=?, private_draft=?, intent=?, confidence=?, flags=?, status='pending' WHERE id=?")
    .bind(g.reply, g.privateMessage || null, out.intent, out.confidence ?? 0, JSON.stringify(g.flags), id).run();
  const canAuto = s.mode === "auto" && !ev.is_test && g.flags.length === 0 && isChannelOn(s, ev.kind);
  if (canAuto) return sendEvent(env, id, g.reply, g.privateMessage, false);
  return { ok: true, status: "pending" };
}

function isChannelOn(s: Settings, kind: string) {
  return kind === "comment" ? s.channels.comments : kind === "dm" ? s.channels.dms : s.channels.stories;
}

/** Actually posts through the official API. Test events are never sent. */
export async function sendEvent(env: Env, id: number, text: string, privateText: string | null | undefined, byHuman: boolean) {
  const ev = await env.DB.prepare("SELECT * FROM events WHERE id=?").bind(id).first<EventRow>();
  if (!ev) return { ok: false, error: "not found" };
  const s = await getSettings(env);
  if (s.mode === "paused") return { ok: false, error: "הסוכן מושהה" };
  text = (text || "").trim();
  if (!text) return { ok: false, error: "אין טקסט" };
  if (ev.is_test) {
    await env.DB.prepare("UPDATE events SET status='sent', final_text=?, sent_at=?, error=? WHERE id=?")
      .bind(text, Date.now(), "אירוע בדיקה — לא נשלח לאינסטגרם", id).run();
    if (byHuman) await learn(env, ev, text);
    return { ok: true, status: "sent", test: true };
  }
  if (!(await messagingWindowOpen(ev))) {
    await env.DB.prepare("UPDATE events SET status='expired', error=? WHERE id=?").bind("חלון התגובה של אינסטגרם נסגר", id).run();
    return { ok: false, error: "חלון התגובה נסגר" };
  }
  try {
    const cid = ev.ext_id.slice(2);
    if (ev.kind === "comment") {
      await replyToComment(env, cid, text);
      if (privateText && s.privateReplyOnLead) {
        try { await privateReply(env, cid, privateText); } catch (e: any) { /* public reply already went out */ await noteError(env, String(e.message || e)); }
      }
    } else {
      if (!ev.from_id) throw new Error("חסר מזהה שולח");
      await sendDm(env, ev.from_id, text);
    }
    await env.DB.prepare("UPDATE events SET status='sent', final_text=?, sent_at=?, error=NULL WHERE id=?").bind(text, Date.now(), id).run();
    if (byHuman) await learn(env, ev, text);
    return { ok: true, status: "sent" };
  } catch (e: any) {
    const msg = String(e?.message || e).slice(0, 400);
    await env.DB.prepare("UPDATE events SET status='failed', error=? WHERE id=?").bind(msg, id).run();
    await noteError(env, msg);
    return { ok: false, error: msg };
  }
}

/** What David approves becomes an example the brain imitates next time (edited ones weigh more). */
async function learn(env: Env, ev: EventRow, text: string) {
  if (!ev.text) return;
  const edited = ev.draft && ev.draft.trim() !== text.trim() ? 1 : 0;
  await env.DB.prepare("INSERT INTO examples(kind,incoming,reply,edited,created_at) VALUES(?,?,?,?,?)")
    .bind(ev.kind, ev.text.slice(0, 500), text.slice(0, 900), edited, Date.now()).run();
  await env.DB.prepare("DELETE FROM examples WHERE id NOT IN (SELECT id FROM examples ORDER BY id DESC LIMIT 200)").run();
}

export async function noteError(env: Env, msg: string) {
  await kvSet(env, "last_error", JSON.stringify({ at: Date.now(), msg }));
}

/** Official API polling: works with Standard Access, before Meta enables webhooks for the app. */
export async function poll(env: Env) {
  const ownId = await kvGet(env, "ig_user_id");
  if (!ownId) return { skipped: "not connected" };
  const ownUsername = (await kvGet(env, "ig_username")) || undefined;
  let inserted = 0;
  try {
    // media list refreshed every 10 minutes (saves rate limit)
    let media: any[] = JSON.parse((await kvGet(env, "media_cache")) || "[]");
    const mediaAt = Number((await kvGet(env, "media_cache_at")) || 0);
    if (Date.now() - mediaAt > 10 * 60e3) {
      const r = await graph(env, "GET", "me/media", { fields: "id,caption,media_type,media_product_type,permalink,timestamp", limit: 6 });
      media = r.data || [];
      await kvSet(env, "media_cache", JSON.stringify(media));
      await kvSet(env, "media_cache_at", String(Date.now()));
    }
    for (const m of media.slice(0, 6)) {
      const c = await graph(env, "GET", `${m.id}/comments`, { fields: "id,text,timestamp,username,from", limit: 25 });
      inserted += await storeEvents(env, parseMediaComments(m, c, ownId, ownUsername));
    }
    const conv = await graph(env, "GET", "me/conversations", {
      platform: "instagram", limit: 10,
      fields: "id,updated_time,messages.limit(5){id,created_time,from,to,message,story,attachments}",
    });
    inserted += await storeEvents(env, parseConversationMessages(conv, ownId));
    await kvSet(env, "poll_last_ok", String(Date.now()));
  } catch (e: any) {
    await noteError(env, "סריקה: " + String(e?.message || e).slice(0, 300));
  }
  return { inserted };
}
