import type { Env } from "./env";
import { kvGet, kvSecretGet, kvSecretSet, kvSet } from "./db";

export const SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
  "instagram_business_content_publish",
];
export const WEBHOOK_FIELDS = ["comments", "messages"];

export class GraphError extends Error {
  constructor(public status: number, public body: any) {
    super(`Graph ${status}: ${JSON.stringify(body?.error?.message || body).slice(0, 300)}`);
  }
}

export interface AppCreds { appId: string; appSecret: string }
export async function getAppCreds(env: Env): Promise<AppCreds | null> {
  const appId = await kvGet(env, "app_id");
  const appSecret = await kvSecretGet(env, "app_secret");
  return appId && appSecret ? { appId, appSecret } : null;
}

export function redirectUri(origin: string) { return origin + "/oauth/callback"; }

export function authorizeUrl(env: Env, appId: string, origin: string, state: string): string {
  const u = new URL(env.IG_OAUTH_BASE + "/oauth/authorize");
  u.searchParams.set("client_id", appId);
  u.searchParams.set("redirect_uri", redirectUri(origin));
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", SCOPES.join(","));
  u.searchParams.set("state", state);
  u.searchParams.set("enable_fb_login", "false");
  return u.toString();
}

async function readJson(r: Response) {
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { raw: t }; }
}

/** code → short-lived → long-lived (60 days). Returns token + ig user id + granted permissions. */
export async function exchangeCode(env: Env, creds: AppCreds, origin: string, code: string) {
  const form = new FormData();
  form.set("client_id", creds.appId);
  form.set("client_secret", creds.appSecret);
  form.set("grant_type", "authorization_code");
  form.set("redirect_uri", redirectUri(origin));
  form.set("code", code.replace(/#_$/, ""));
  const r1 = await fetch(env.IG_API_BASE + "/oauth/access_token", { method: "POST", body: form });
  const j1 = await readJson(r1);
  if (!r1.ok) throw new GraphError(r1.status, j1);
  const short = j1.data?.[0] ?? j1; // docs show both shapes
  const u = new URL(env.GRAPH_BASE + "/access_token");
  u.searchParams.set("grant_type", "ig_exchange_token");
  u.searchParams.set("client_secret", creds.appSecret);
  u.searchParams.set("access_token", short.access_token);
  const r2 = await fetch(u);
  const j2 = await readJson(r2);
  if (!r2.ok) throw new GraphError(r2.status, j2);
  return {
    token: j2.access_token as string,
    expiresAt: Date.now() + Number(j2.expires_in || 5184000) * 1000,
    userId: String(short.user_id || ""),
    permissions: String(short.permissions || ""),
  };
}

export async function getToken(env: Env): Promise<string | null> {
  return kvSecretGet(env, "ig_token");
}

export async function graph(env: Env, method: "GET" | "POST" | "DELETE", path: string, params: Record<string, any> = {}, token?: string) {
  const tk = token ?? (await getToken(env));
  if (!tk) throw new GraphError(401, { error: { message: "not connected" } });
  const u = new URL(`${env.GRAPH_BASE}/${env.GRAPH_VERSION}/${path.replace(/^\//, "")}`);
  const init: RequestInit = { method, headers: { Authorization: "Bearer " + tk } };
  if (method === "GET") {
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  } else {
    (init.headers as any)["Content-Type"] = "application/json";
    init.body = JSON.stringify(params);
  }
  const r = await fetch(u, init);
  const j = await readJson(r);
  if (!r.ok || j?.error) throw new GraphError(r.status, j);
  return j;
}

export async function fetchProfile(env: Env, token: string) {
  return graph(env, "GET", "me", { fields: "user_id,username,name,account_type,profile_picture_url,followers_count,media_count" }, token);
}

/** Turns on webhook delivery for this account. Fails (and we report it) until Meta grants access. */
export async function subscribeWebhooks(env: Env, token: string) {
  const u = new URL(`${env.GRAPH_BASE}/${env.GRAPH_VERSION}/me/subscribed_apps`);
  u.searchParams.set("subscribed_fields", WEBHOOK_FIELDS.join(","));
  u.searchParams.set("access_token", token);
  const r = await fetch(u, { method: "POST" });
  const j = await readJson(r);
  return { ok: r.ok && j?.success === true, body: j };
}

export async function refreshTokenIfNeeded(env: Env, force = false) {
  const tk = await getToken(env);
  if (!tk) return { refreshed: false };
  const exp = Number((await kvGet(env, "ig_token_expires_at")) || 0);
  const tenDays = 10 * 864e5;
  if (!force && exp - Date.now() > tenDays) return { refreshed: false };
  const u = new URL(env.GRAPH_BASE + "/refresh_access_token");
  u.searchParams.set("grant_type", "ig_refresh_token");
  u.searchParams.set("access_token", tk);
  const r = await fetch(u);
  const j = await readJson(r);
  if (!r.ok) throw new GraphError(r.status, j);
  await kvSecretSet(env, "ig_token", j.access_token);
  await kvSet(env, "ig_token_expires_at", String(Date.now() + Number(j.expires_in || 5184000) * 1000));
  return { refreshed: true };
}

export async function replyToComment(env: Env, commentId: string, text: string) {
  return graph(env, "POST", `${commentId}/replies`, { message: text });
}
export async function privateReply(env: Env, commentId: string, text: string) {
  return graph(env, "POST", "me/messages", { recipient: { comment_id: commentId }, message: { text } });
}
export async function sendDm(env: Env, igsid: string, text: string) {
  return graph(env, "POST", "me/messages", { recipient: { id: igsid }, message: { text } });
}
