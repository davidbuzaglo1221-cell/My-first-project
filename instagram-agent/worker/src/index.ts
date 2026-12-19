import type { Env } from "./env";
import { checkSession, makeSession, randomToken, safeEqual, verifyMetaSignature } from "./crypto";
import { ensureToken, getSettings, kvDel, kvGet, kvJson, kvSecretSet, kvSet, saveSettings, type EventRow } from "./db";
import {
  authorizeUrl, exchangeCode, fetchProfile, getAppCreds, redirectUri, refreshTokenIfNeeded, subscribeWebhooks, SCOPES, WEBHOOK_FIELDS,
} from "./meta";
import { parseWebhook, storeEvents, type Incoming, type Kind } from "./ingest";
import { acceptResult, claimJob, noteError, poll, sendEvent } from "./engine";
import DASHBOARD from "./ui/dashboard.html";
import BRIDGE from "../../bridge/bridge.mjs";
import INSTALL from "../../bridge/install-mac.sh";

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

function cookie(req: Request, name: string) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : undefined;
}
async function isAdmin(req: Request, env: Env) { return checkSession(env.ADMIN_KEY, cookie(req, "sid")); }
async function isBridge(req: Request, env: Env) {
  const h = req.headers.get("authorization") || "";
  const t = await kvGet(env, "bridge_token");
  return !!t && h.startsWith("Bearer ") && safeEqual(h.slice(7), t);
}

async function state(env: Env, origin: string) {
  const [s, app, igUser, igName, igPic, tokenExp, connectedAt, perms, sub, whAt, pollOk, lastErr, bridgeSeen, bridgeModel, bridgeModels] = await Promise.all([
    getSettings(env), getAppCreds(env), kvGet(env, "ig_user_id"), kvGet(env, "ig_username"), kvGet(env, "ig_picture"),
    kvGet(env, "ig_token_expires_at"), kvGet(env, "connected_at"), kvGet(env, "ig_permissions"),
    kvJson<any>(env, "webhook_subscribe", null), kvGet(env, "webhook_last_at"), kvGet(env, "poll_last_ok"),
    kvJson<any>(env, "last_error", null), kvGet(env, "bridge_last_seen"), kvGet(env, "bridge_model"), kvJson<string[]>(env, "bridge_models", []),
  ]);
  const counts = await env.DB.prepare(
    `SELECT kind, status, is_test, COUNT(*) n FROM events GROUP BY kind, status, is_test`
  ).all<{ kind: string; status: string; is_test: number; n: number }>();
  const today = await env.DB.prepare(`SELECT COUNT(*) n FROM events WHERE received_at>? AND is_test=0`).bind(Date.now() - 864e5).first<{ n: number }>();
  const examples = await env.DB.prepare(`SELECT COUNT(*) n FROM examples`).first<{ n: number }>();
  return {
    settings: s,
    setup: {
      appIdSet: !!app, appId: app?.appId || "",
      callbackUrl: origin + "/webhook", redirectUri: redirectUri(origin),
      verifyToken: await ensureToken(env, "verify_token"),
      bridgeToken: await ensureToken(env, "bridge_token"),
      origin, scopes: SCOPES, webhookFields: WEBHOOK_FIELDS,
    },
    instagram: igUser ? {
      connected: true, userId: igUser, username: igName, picture: igPic,
      tokenExpiresAt: Number(tokenExp || 0), connectedAt: Number(connectedAt || 0), permissions: perms,
    } : { connected: false },
    webhooks: { subscribe: sub, lastEventAt: Number(whAt || 0) },
    polling: { lastOkAt: Number(pollOk || 0) },
    brain: { lastSeen: Number(bridgeSeen || 0), online: Date.now() - Number(bridgeSeen || 0) < 45e3, model: bridgeModel, models: bridgeModels },
    lastError: lastErr,
    counts: counts.results || [],
    today: today?.n || 0,
    examples: examples?.n || 0,
  };
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const p = url.pathname;
  const body = req.method === "POST" ? await req.json<any>().catch(() => ({})) : {};

  if (p === "/api/login" && req.method === "POST") {
    if (!body.key || !safeEqual(String(body.key), env.ADMIN_KEY)) return json({ error: "קוד שגוי" }, 401);
    return json({ ok: true }, 200, { "set-cookie": `sid=${await makeSession(env.ADMIN_KEY)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` });
  }
  // ---- bridge (David's computer running Ollama) ----
  if (p.startsWith("/api/bridge/")) {
    if (!(await isBridge(req, env))) return json({ error: "unauthorized" }, 401);
    if (p === "/api/bridge/hello") {
      await kvSet(env, "bridge_last_seen", String(Date.now()));
      if (Array.isArray(body.models)) await kvSet(env, "bridge_models", JSON.stringify(body.models.slice(0, 30)));
      return json({ ok: true, model: (await getSettings(env)).model });
    }
    if (p === "/api/bridge/next") return json({ job: await claimJob(env) });
    if (p === "/api/bridge/result" && req.method === "POST") {
      if (body.error) {
        await env.DB.prepare("UPDATE events SET claimed_at=NULL WHERE id=? AND status='thinking'").bind(Number(body.id)).run();
        await noteError(env, "מוח: " + String(body.error).slice(0, 300));
        return json({ ok: true });
      }
      return json(await acceptResult(env, Number(body.id), body.output, body.model));
    }
    return json({ error: "not found" }, 404);
  }

  if (!(await isAdmin(req, env))) return json({ error: "צריך להתחבר" }, 401);

  if (p === "/api/logout") return json({ ok: true }, 200, { "set-cookie": "sid=; Path=/; Max-Age=0" });
  if (p === "/api/state") return json(await state(env, url.origin));
  if (p === "/api/events") {
    const st = url.searchParams.get("status");
    const lim = Math.min(Number(url.searchParams.get("limit") || 50), 200);
    const q = st === "pending" ? "WHERE status IN ('pending','thinking')" : st === "history" ? "WHERE status IN ('sent','rejected','skipped','failed','expired')" : "";
    const r = await env.DB.prepare(`SELECT * FROM events ${q} ORDER BY received_at DESC LIMIT ?`).bind(lim).all<EventRow>();
    return json({ events: r.results || [] });
  }
  const m = p.match(/^\/api\/events\/(\d+)\/(approve|reject|regenerate)$/);
  if (m && req.method === "POST") {
    const id = Number(m[1]);
    if (m[2] === "approve") return json(await sendEvent(env, id, String(body.text || ""), body.private_text ?? null, true));
    if (m[2] === "reject") { await env.DB.prepare("UPDATE events SET status='rejected' WHERE id=?").bind(id).run(); return json({ ok: true }); }
    await env.DB.prepare("UPDATE events SET status='thinking', claimed_at=NULL, draft=NULL, private_draft=NULL, flags=NULL, error=NULL WHERE id=? AND status IN ('pending','failed','rejected')").bind(id).run();
    return json({ ok: true });
  }
  if (p === "/api/settings" && req.method === "POST") return json({ settings: await saveSettings(env, body) });
  if (p === "/api/app" && req.method === "POST") {
    const appId = String(body.app_id || "").trim(), secret = String(body.app_secret || "").trim();
    if (!/^\d{6,25}$/.test(appId)) return json({ error: "מזהה האפליקציה צריך להיות מספר" }, 400);
    if (!/^[a-f0-9]{32}$/i.test(secret)) return json({ error: "הסוד צריך להיות 32 תווים (אותיות ומספרים)" }, 400);
    await kvSet(env, "app_id", appId);
    await kvSecretSet(env, "app_secret", secret);
    return json({ ok: true });
  }
  if (p === "/api/test" && req.method === "POST") {
    const kind = (["comment", "dm", "story_reply", "story_mention"].includes(body.kind) ? body.kind : "dm") as Kind;
    const ev: Incoming = {
      ext_id: "t:" + randomToken(8), kind, source: "test", from_id: "test-user", from_username: String(body.username || "test_client"),
      text: String(body.text || "").slice(0, 900), media_caption: kind === "comment" ? String(body.caption || "רילס חדש: פייד נקי וטקסטורה למעלה") : undefined,
      media_type: kind === "comment" ? "REELS" : undefined, received_at: Date.now(),
    };
    await storeEvents(env, [ev]);
    return json({ ok: true });
  }
  if (p === "/api/poll" && req.method === "POST") return json(await poll(env));
  if (p === "/api/resubscribe" && req.method === "POST") {
    const { getToken } = await import("./meta");
    const tk = await getToken(env);
    if (!tk) return json({ error: "לא מחובר" }, 400);
    const r = await subscribeWebhooks(env, tk);
    await kvSet(env, "webhook_subscribe", JSON.stringify({ at: Date.now(), ...r }));
    return json(r);
  }
  if (p === "/api/disconnect" && req.method === "POST") {
    for (const k of ["ig_token", "ig_token_expires_at", "ig_user_id", "ig_username", "ig_picture", "ig_permissions", "connected_at", "webhook_subscribe", "media_cache", "media_cache_at"]) await kvDel(env, k);
    return json({ ok: true });
  }
  return json({ error: "not found" }, 404);
}

async function oauthCallback(req: Request, env: Env, url: URL) {
  const back = (q: string) => Response.redirect(url.origin + "/?" + q + "#connect", 302);
  if (url.searchParams.get("error")) return back("oauth=denied");
  const st = url.searchParams.get("state") || "";
  const saved = await kvJson<{ v: string; exp: number } | null>(env, "oauth_state", null);
  if (!saved || !safeEqual(saved.v, st) || saved.exp < Date.now()) return back("oauth=state");
  await kvDel(env, "oauth_state");
  const creds = await getAppCreds(env);
  if (!creds) return back("oauth=noapp");
  try {
    const t = await exchangeCode(env, creds, url.origin, url.searchParams.get("code") || "");
    const prof = await fetchProfile(env, t.token);
    await kvSecretSet(env, "ig_token", t.token);
    await kvSet(env, "ig_token_expires_at", String(t.expiresAt));
    await kvSet(env, "ig_user_id", String(prof.user_id || prof.id || t.userId));
    await kvSet(env, "ig_username", String(prof.username || ""));
    if (prof.profile_picture_url) await kvSet(env, "ig_picture", prof.profile_picture_url);
    await kvSet(env, "ig_permissions", t.permissions);
    await kvSet(env, "connected_at", String(Date.now()));
    const sub = await subscribeWebhooks(env, t.token);
    await kvSet(env, "webhook_subscribe", JSON.stringify({ at: Date.now(), ...sub }));
    return back("oauth=ok");
  } catch (e: any) {
    await noteError(env, "התחברות: " + String(e?.message || e).slice(0, 300));
    return back("oauth=fail");
  }
}

async function webhook(req: Request, env: Env, url: URL) {
  if (req.method === "GET") {
    const verify = await kvGet(env, "verify_token");
    if (url.searchParams.get("hub.mode") === "subscribe" && verify && safeEqual(url.searchParams.get("hub.verify_token") || "", verify))
      return new Response(url.searchParams.get("hub.challenge") || "", { status: 200 });
    return new Response("forbidden", { status: 403 });
  }
  const raw = new Uint8Array(await req.arrayBuffer());
  const creds = await getAppCreds(env);
  if (!creds || !(await verifyMetaSignature(creds.appSecret, raw, req.headers.get("x-hub-signature-256"))))
    return new Response("bad signature", { status: 403 });
  let body: any;
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response("ok"); }
  await kvSet(env, "webhook_last_at", String(Date.now()));
  await storeEvents(env, parseWebhook(body, (await kvGet(env, "ig_user_id")) || undefined));
  return new Response("ok");
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === "/webhook") return await webhook(req, env, url);
      if (p === "/oauth/callback") return await oauthCallback(req, env, url);
      if (p === "/oauth/start") {
        if (!(await isAdmin(req, env))) return Response.redirect(url.origin + "/", 302);
        const creds = await getAppCreds(env);
        if (!creds) return Response.redirect(url.origin + "/?oauth=noapp#connect", 302);
        const v = randomToken(18);
        await kvSet(env, "oauth_state", JSON.stringify({ v, exp: Date.now() + 15 * 60e3 }));
        return Response.redirect(authorizeUrl(env, creds.appId, url.origin, v), 302);
      }
      if (p.startsWith("/api/")) return await handleApi(req, env, url);
      if (p === "/bridge.mjs") return new Response(BRIDGE, { headers: { "content-type": "text/javascript; charset=utf-8" } });
      if (p === "/install-mac.sh") {
        const t = url.searchParams.get("t") || "";
        const real = await kvGet(env, "bridge_token");
        if (!real || !safeEqual(t, real)) return new Response("forbidden", { status: 403 });
        const s = await getSettings(env);
        return new Response(INSTALL.replaceAll("__ORIGIN__", url.origin).replaceAll("__TOKEN__", real).replaceAll("__MODEL__", s.model),
          { headers: { "content-type": "text/plain; charset=utf-8" } });
      }
      if (p === "/" || p === "/index.html")
        return new Response(DASHBOARD, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "no-referrer" } });
      if (p === "/privacy") return new Response(PRIVACY, { headers: { "content-type": "text/html; charset=utf-8" } });
      return new Response("not found", { status: 404 });
    } catch (e: any) {
      await noteError(env, String(e?.message || e).slice(0, 300)).catch(() => {});
      return json({ error: "שגיאה פנימית" }, 500);
    }
  },
  async scheduled(ev: ScheduledController, env: Env, ctx: ExecutionContext) {
    if (ev.cron === "17 3 * * *") ctx.waitUntil(refreshTokenIfNeeded(env).catch((e) => noteError(env, "רענון: " + e.message)));
    else ctx.waitUntil(poll(env));
  },
};

// Meta requires a privacy policy URL before an app can go Live.
const PRIVACY = `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>מדיניות פרטיות</title>
<body style="font-family:system-ui;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.7;background:#0c0b0a;color:#ede6d8">
<h1>מדיניות פרטיות</h1>
<p>השירות הזה הוא עוזר אישי לניהול התגובות וההודעות בחשבון האינסטגרם העסקי של בעליו בלבד. הוא מקבל תגובות והודעות שנשלחו לחשבון דרך הממשק הרשמי של מטא, כדי לנסח ולשלוח תשובות.</p>
<p>נשמרים רק: טקסט ההודעה או התגובה, שם המשתמש, מזהה שמטא מספקת, והתשובה שנשלחה. המידע לא נמכר ולא מועבר לאף גורם. אסימוני גישה נשמרים מוצפנים.</p>
<p>למחיקת מידע: שלחו הודעה לחשבון ובקשו מחיקה, והמידע יימחק תוך 30 יום.</p></body></html>`;
