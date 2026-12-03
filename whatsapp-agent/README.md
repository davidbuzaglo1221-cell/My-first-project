# WhatsApp agent (David)

Answers clients on WhatsApp in David's voice, collects booking requests and sends each one to David for approval. A client is confirmed only after David taps "אשר".

- `src/agent.js` — conversation brain (pure, Hebrew intent rules, no AI cost).
- `src/whatsapp.js` — WhatsApp Cloud API payloads, webhook parsing, signature check.
- `src/server.js` — webhook server (`GET/POST /webhook`, `/health`).
- `config.json` — services, prices (draft), hours, location text.
- `sim/` — test page with the real agent inside (`npm run sim` builds `sim/index.html`).
- `npm test` — conversation, limits, webhook and server tests.

## Environment variables (set on the host, never in code)
`WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `OWNER_PHONE` (David's personal number, e.g. 9725XXXXXXXX), `PORT`, `DATA_FILE`.

## Still open before going live
1. Real prices, services and hours from David (current ones are drafts).
2. A Meta business account + WhatsApp number (Coexistence keeps the Business app on the same number).
3. An always-on host for the webhook.
4. Optional AI understanding for free text (costs money; needs David's budget approval).
