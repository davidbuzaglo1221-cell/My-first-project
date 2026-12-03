// Translation between the agent's messages and the WhatsApp Cloud API (Meta).
// Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
import { createHmac, timingSafeEqual } from 'node:crypto';
import { LIMITS } from './agent.js';

const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// Agent message -> Cloud API request body
export function toCloudPayload(m) {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to: String(m.to) };
  if (m.type === 'text') return { ...base, type: 'text', text: { body: m.body, preview_url: false } };
  if (m.type === 'buttons') {
    return {
      ...base, type: 'interactive',
      interactive: {
        type: 'button', body: { text: m.body },
        action: { buttons: m.buttons.slice(0, LIMITS.buttons).map((b) => ({ type: 'reply', reply: { id: b.id, title: cut(b.title, LIMITS.buttonTitle) } })) },
      },
    };
  }
  if (m.type === 'list') {
    return {
      ...base, type: 'interactive',
      interactive: {
        type: 'list', body: { text: m.body },
        action: {
          button: cut(m.button, LIMITS.listButton),
          sections: [{ title: cut(m.button, 24), rows: m.rows.slice(0, LIMITS.rows).map((r) => ({
            id: r.id, title: cut(r.title, LIMITS.rowTitle), ...(r.description ? { description: cut(r.description, LIMITS.rowDesc) } : {}),
          })) }],
        },
      },
    };
  }
  throw new Error(`unknown message type ${m.type}`);
}

// Cloud API webhook body -> [{ from, msg }] for the agent
export function fromWebhook(body) {
  const out = [];
  for (const entry of body?.entry || []) {
    for (const change of entry.changes || []) {
      const v = change.value || {};
      const names = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name]));
      for (const m of v.messages || []) {
        const profileName = names[m.from];
        let msg = null;
        if (m.type === 'text') msg = { type: 'text', text: m.text?.body || '' };
        else if (m.type === 'interactive' && m.interactive?.type === 'button_reply') msg = { type: 'reply', id: m.interactive.button_reply.id, title: m.interactive.button_reply.title };
        else if (m.type === 'interactive' && m.interactive?.type === 'list_reply') msg = { type: 'reply', id: m.interactive.list_reply.id, title: m.interactive.list_reply.title };
        else if (m.type === 'button') msg = { type: 'text', text: m.button?.text || '' };
        else msg = { type: 'text', text: '', media: m.type }; // voice note, photo, sticker...
        out.push({ from: m.from, id: m.id, msg: { ...msg, profileName } });
      }
    }
  }
  return out;
}

// Meta signs every webhook with the app secret (header X-Hub-Signature-256)
export function validSignature(rawBody, header, appSecret) {
  if (!appSecret) return true; // not configured yet (local testing only)
  if (!header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const a = Buffer.from(header.slice(7), 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function send(payload, { token, phoneNumberId, apiVersion = 'v23.0', fetchImpl = fetch }) {
  const res = await fetchImpl(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`WhatsApp send failed ${res.status}: ${await res.text()}`);
  return res.json();
}
