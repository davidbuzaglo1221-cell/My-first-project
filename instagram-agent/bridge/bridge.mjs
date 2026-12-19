#!/usr/bin/env node
// The bridge between the agent in the cloud and Ollama on this computer.
// It only makes OUTGOING requests (no open ports): asks the agent for the next message to answer,
// runs it through the local model, sends the draft back. Node 18+, no dependencies.
const AGENT_URL = (process.env.AGENT_URL || "").replace(/\/$/, "");
const TOKEN = process.env.BRIDGE_TOKEN || "";
const OLLAMA = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const MODEL_OVERRIDE = process.env.MODEL || "";
if (!AGENT_URL || !TOKEN) { console.error("חסר AGENT_URL או BRIDGE_TOKEN"); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function agent(path, body) {
  const r = await fetch(AGENT_URL + path, {
    method: body ? "POST" : "GET",
    headers: { authorization: "Bearer " + TOKEN, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`agent ${path} ${r.status}`);
  return r.json();
}

async function models() {
  try { const r = await fetch(OLLAMA + "/api/tags"); return (await r.json()).models.map((m) => m.name); } catch { return null; }
}

async function imageB64(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok || !(r.headers.get("content-type") || "").startsWith("image/")) return null;
    return Buffer.from(await r.arrayBuffer()).toString("base64");
  } catch { return null; }
}

async function chat(model, messages, schema, images) {
  const msgs = messages.map((m) => ({ ...m }));
  if (images) msgs[msgs.length - 1].images = images;
  const r = await fetch(OLLAMA + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, messages: msgs, format: schema, stream: false, think: false, keep_alive: "30m", options: { temperature: 0.6, num_ctx: 8192 } }),
    signal: AbortSignal.timeout(180000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || "ollama " + r.status);
  return j.message?.content || "";
}

async function handle(job) {
  const model = MODEL_OVERRIDE || job.model;
  let images = null;
  if (job.image_url) { const b = await imageB64(job.image_url); if (b) images = [b]; }
  let out;
  try { out = await chat(model, job.messages, job.schema, images); }
  catch (e) { if (!images) throw e; out = await chat(model, job.messages, job.schema, null); } // model without vision
  await agent("/api/bridge/result", { id: job.id, output: out, model });
  log("ענה על", job.id);
}

let lastHello = 0;
for (;;) {
  try {
    if (Date.now() - lastHello > 30000) {
      const ms = await models();
      await agent("/api/bridge/hello", { models: ms || [], ollama: !!ms });
      lastHello = Date.now();
      if (!ms) { log("אולמה לא עונה ב-" + OLLAMA); await sleep(10000); continue; }
    }
    const { job } = await agent("/api/bridge/next");
    if (!job) { await sleep(4000); continue; }
    try { await handle(job); }
    catch (e) { log("שגיאה", e.message); await agent("/api/bridge/result", { id: job.id, error: e.message }).catch(() => {}); await sleep(5000); }
  } catch (e) { log("אין חיבור לסוכן:", e.message); await sleep(15000); }
}
