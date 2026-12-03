// Webhook server for the WhatsApp Cloud API.
// GET  /webhook  -> Meta's one-time verification
// POST /webhook  -> incoming messages; the agent answers through the Cloud API
// GET  /health   -> "ok"
// Settings come from environment variables (never in code):
//   WA_TOKEN, WA_PHONE_NUMBER_ID, WA_VERIFY_TOKEN, WA_APP_SECRET, OWNER_PHONE, PORT, DATA_FILE
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAgent, emptyStore } from './agent.js';
import { toCloudPayload, fromWebhook, validSignature, send } from './whatsapp.js';

export function createServer({ config, env = process.env, sendImpl = send, dataFile } = {}) {
  const file = dataFile || env.DATA_FILE;
  const store = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : emptyStore();
  const agent = createAgent({ ...config, ownerPhone: env.OWNER_PHONE }, store);
  const seen = new Set(); // Meta may deliver the same message twice

  const save = () => { if (file) writeFileSync(file, JSON.stringify(store, null, 1)); };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/health') { res.end('ok'); return; }

    if (req.method === 'GET' && url.pathname === '/webhook') {
      const ok = url.searchParams.get('hub.mode') === 'subscribe' && env.WA_VERIFY_TOKEN
        && url.searchParams.get('hub.verify_token') === env.WA_VERIFY_TOKEN;
      res.writeHead(ok ? 200 : 403, { 'Content-Type': 'text/plain' });
      res.end(ok ? url.searchParams.get('hub.challenge') : 'forbidden');
      return;
    }

    if (req.method === 'POST' && url.pathname === '/webhook') {
      const chunks = [];
      for await (const ch of req) chunks.push(ch);
      const raw = Buffer.concat(chunks);
      if (!validSignature(raw, req.headers['x-hub-signature-256'], env.WA_APP_SECRET)) {
        res.writeHead(401); res.end(); return;
      }
      res.writeHead(200); res.end(); // answer Meta at once, then work
      let body; try { body = JSON.parse(raw.toString('utf8')); } catch { return; }
      for (const { from, id, msg } of fromWebhook(body)) {
        if (seen.has(id)) continue;
        seen.add(id);
        if (seen.size > 5000) seen.clear();
        const outgoing = agent.handle(from, msg);
        save();
        for (const m of outgoing) {
          try { await sendImpl(toCloudPayload(m), { token: env.WA_TOKEN, phoneNumberId: env.WA_PHONE_NUMBER_ID }); }
          catch (e) { console.error('שליחה נכשלה', e.message); }
        }
      }
      return;
    }
    res.writeHead(404); res.end();
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  const port = Number(process.env.PORT || 8080);
  createServer({ config }).listen(port, () => console.log(`הסוכן מאזין בפורט ${port}`));
}
