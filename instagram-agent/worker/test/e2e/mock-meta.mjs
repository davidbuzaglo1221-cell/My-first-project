// Mock of Meta's Instagram endpoints for local end-to-end runs. Records everything we "send".
import http from "node:http";
const ME = "17841400000000001";
const sent = [];
const now = () => new Date().toISOString().replace("Z", "+0000");
let convMsgs = [], comments = [];
const j = (res, code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  let body = ""; for await (const c of req) body += c;
  const p = u.pathname.replace(/^\/v\d+\.\d+/, "");
  if (u.pathname === "/oauth/authorize") {
    const r = new URL(u.searchParams.get("redirect_uri")); r.searchParams.set("code", "CODE123"); r.searchParams.set("state", u.searchParams.get("state"));
    res.writeHead(302, { location: r.toString() + "#_" }); return res.end();
  }
  if (u.pathname === "/oauth/access_token") return j(res, 200, { data: [{ access_token: "SHORT", user_id: ME, permissions: "instagram_business_basic,instagram_business_manage_comments,instagram_business_manage_messages" }] });
  if (u.pathname === "/access_token") return j(res, 200, { access_token: "LONGTOKEN", token_type: "bearer", expires_in: 5183944 });
  if (u.pathname === "/refresh_access_token") return j(res, 200, { access_token: "LONGTOKEN2", expires_in: 5183944 });
  if (req.headers.authorization && req.headers.authorization !== "Bearer LONGTOKEN" && req.headers.authorization !== "Bearer LONGTOKEN2") return j(res, 401, { error: { message: "bad token" } });
  if (p === "/me" && req.method === "GET") return j(res, 200, { user_id: ME, username: "david.barber", account_type: "BUSINESS" });
  if (p === "/me/subscribed_apps") return j(res, 400, { error: { message: "Application does not have Advanced Access" } });
  if (p === "/me/media") return j(res, 200, { data: [{ id: "M1", caption: "פייד נמוך + טקסטורה", media_product_type: "REELS", timestamp: now() }] });
  if (p === "/M1/comments") return j(res, 200, { data: comments });
  if (p === "/me/conversations") return j(res, 200, { data: [{ id: "CV1", updated_time: now(), messages: { data: convMsgs } }] });
  if (req.method === "POST" && /\/replies$/.test(p)) { sent.push({ type: "comment_reply", to: p.split("/")[1], body: JSON.parse(body) }); return j(res, 200, { id: "R" + sent.length }); }
  if (req.method === "POST" && p === "/me/messages") { sent.push({ type: "message", body: JSON.parse(body) }); return j(res, 200, { recipient_id: "x", message_id: "MID" + sent.length }); }
  if (p === "/__sent") return j(res, 200, sent);
  if (p === "/__seed" && req.method === "POST") { const s = JSON.parse(body); comments = s.comments.map((c) => ({ ...c, timestamp: now() })); convMsgs = s.messages.map((m) => ({ ...m, created_time: now() })); return j(res, 200, { ok: true }); }
  j(res, 404, { error: { message: "mock: " + req.method + " " + u.pathname } });
}).listen(9911, () => console.log("mock meta on 9911"));
