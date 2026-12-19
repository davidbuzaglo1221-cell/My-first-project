// Full local flow: login → app creds → Instagram OAuth (mock) → polling + signed webhook → bridge/brain → guardrails → send → learn.
const { chromium, devices } = require("playwright");
const { spawn } = require("child_process");
const crypto = require("crypto");
const A = "http://localhost:8787", M = "http://127.0.0.1:9911";
const OLLAMA = process.env.OLLAMA_URL || "http://127.0.0.1:11435";
const SHOTS = process.env.SHOTS || "/tmp/claude-0/shots";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, cond, extra = "") => { console.log((cond ? "PASS " : "FAIL ") + name + (extra ? " — " + extra : "")); if (!cond) fails++; };

(async () => {
  require("fs").mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 14 Pro"] });
  const page = await ctx.newPage();
  await page.goto(A + "/");
  await page.waitForSelector("#login:not(.hidden)");
  await page.screenshot({ path: SHOTS + "/0-login.png" });
  await page.fill("#key", "wrong");
  await page.click("#loginBtn");
  await page.waitForTimeout(500);
  check("wrong key rejected", (await page.textContent("#loginErr")).includes("שגוי"));
  await page.fill("#key", "dev-admin-key-123");
  await page.click("#loginBtn");
  await page.waitForSelector("#v-home:not(.hidden)");
  const api = async (path, body) => (await page.request[body ? "post" : "get"](A + path, body ? { data: body } : undefined)).json();

  // 1) Meta app credentials via the connect screen
  await page.goto(A + "/#connect"); await page.waitForSelector("#appId");
  await page.screenshot({ path: SHOTS + "/1-connect-empty.png", fullPage: true });
  await page.fill("#appId", "1234567890123");
  await page.fill("#appSecret", "0123456789abcdef0123456789abcdef");
  await page.click("#saveApp"); await page.waitForTimeout(800);
  let st = await api("/api/state");
  check("app creds saved", st.setup.appIdSet);

  // prices so the brain can quote
  await api("/api/settings", { prices: [{ name: "תספורת", price: "80 ₪" }, { name: "תספורת + זקן", price: "110 ₪" }], booking: "כותבים לי בפרטי איזה יום נוח, ואני חוזר עם שעה" });

  // 2) OAuth
  await page.goto(A + "/#connect"); await page.waitForSelector("a.btn.ig:not(.hidden)");
  await page.click("a.btn.ig"); await page.waitForURL(/oauth=ok|#connect/); await page.waitForTimeout(800);
  st = await api("/api/state");
  check("instagram connected via OAuth", st.instagram.connected && st.instagram.username === "david.barber");
  check("webhook subscribe honestly reported as not approved", st.webhooks.subscribe && st.webhooks.subscribe.ok === false);

  // 3) polling picks up comment, DM, story reply
  await fetch(M + "/__seed", { method: "POST", body: JSON.stringify({
    comments: [{ id: "K1", text: "כמה עולה תספורת?", username: "rami", from: { id: "u5", username: "rami" } }],
    messages: [
      { id: "X1", from: { id: "u1", username: "dani" }, message: "יש לך מקום מחר?" },
      { id: "X2", from: { id: "u2", username: "noa" }, message: "וואו איזה סטורי", story: { reply_to: { link: M + "/nope.jpg", id: "s" } } },
      { id: "X3", from: { id: "17841400000000001" }, message: "הודעה שלי" },
    ] }) });
  await fetch(A + "/__scheduled?cron=*/2+*+*+*+*"); await sleep(1500);
  // 4) signed webhook
  const v = await fetch(`${A}/webhook?hub.mode=subscribe&hub.verify_token=${st.setup.verifyToken}&hub.challenge=4242`);
  check("webhook verification echoes challenge", (await v.text()) === "4242");
  const bad = await fetch(`${A}/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1`);
  check("webhook verification rejects wrong token", bad.status === 403);
  const payload = JSON.stringify({ object: "instagram", entry: [{ id: "17841400000000001", time: Date.now(), messaging: [{ sender: { id: "u7" }, recipient: { id: "17841400000000001" }, timestamp: Date.now(), message: { mid: "W1", text: "כמה עולה תספורת עם זקן?" } }] }] });
  const sig = "sha256=" + crypto.createHmac("sha256", "0123456789abcdef0123456789abcdef").update(payload).digest("hex");
  const w = await fetch(A + "/webhook", { method: "POST", headers: { "x-hub-signature-256": sig, "content-type": "application/json" }, body: payload });
  check("signed webhook accepted", w.status === 200);
  const w2 = await fetch(A + "/webhook", { method: "POST", headers: { "x-hub-signature-256": "sha256=00", "content-type": "application/json" }, body: payload });
  check("forged webhook rejected", w2.status === 403);
  await fetch(A + "/webhook", { method: "POST", headers: { "x-hub-signature-256": sig, "content-type": "application/json" }, body: payload }); // duplicate delivery
  let ev = (await api("/api/events?limit=50")).events;
  check("4 events ingested, own message + duplicate ignored", ev.length === 4, ev.map((e) => e.kind + ":" + e.source).join(","));
  check("story reply recognised", ev.some((e) => e.kind === "story_reply"));

  // 5) brain via bridge, auto mode
  await api("/api/settings", { mode: "auto" });
  const bridge = spawn("node", ["../bridge/bridge.mjs"], { env: { ...process.env, AGENT_URL: A, BRIDGE_TOKEN: st.setup.bridgeToken, OLLAMA_URL: OLLAMA } });
  bridge.stdout.on("data", (d) => process.env.DEBUG && process.stdout.write("[bridge] " + d));
  for (let i = 0; i < 150; i++) { ev = (await api("/api/events?limit=50")).events; if (!ev.some((e) => e.status === "thinking")) break; await sleep(2000); }
  st = await api("/api/state");
  check("brain online", st.brain.online);
  for (const e of ev) console.log("   ", e.kind, "|", e.text, "→", e.status, "|", e.final_text || e.draft, "|", e.private_draft || "", "|", e.flags);
  const sent = await (await fetch(M + "/__sent")).json();
  console.log("    sent to Meta:", JSON.stringify(sent));
  check("nothing invented went out (every sent number is in the price list)", sent.every((s) => ((JSON.stringify(s.body).match(/\d+/g) || []).filter((n) => Number(n) >= 20 && !["80", "110"].includes(n) && !/^u\d|^K/.test(n)).length === 0)));
  const sentTexts = sent.map((s) => JSON.stringify(s.body));
  check("no promised time slot was sent", !sentTexts.some((t) => /\d{1,2}:\d{2}/.test(t)));

  // 6) approve a held item with an edit → learning
  let pending = ev.filter((e) => e.status === "pending");
  if (pending[0]) {
    await page.goto(A + "/#queue"); await page.waitForSelector(".item[data-id]");
    await page.screenshot({ path: SHOTS + "/2-queue.png", fullPage: true });
    const item = page.locator(`.item[data-id="${pending[0].id}"]`);
    await item.locator(".draft").fill("מחר קצת עמוס אחי. תכתוב לי איזה יום נוח לך השבוע ואני מסדר לך");
    await item.locator(".a-send").click(); await page.waitForTimeout(1200);
    st = await api("/api/state");
    check("approved edit sent and learned", st.examples >= 1, "examples=" + st.examples);
  } else check("something held for approval", false);

  // 7) test event never reaches Instagram
  const before = (await (await fetch(M + "/__sent")).json()).length;
  await page.goto(A + "/#connect"); await page.waitForSelector("#sendTest");
  await page.selectOption("#tKind", "comment"); await page.fill("#tText", "אש של תספורת 🔥");
  await page.click("#sendTest");
  for (let i = 0; i < 60; i++) { ev = (await api("/api/events?status=pending")).events; if (ev.some((e) => e.is_test && e.status === "pending")) break; await sleep(2000); }
  const t = ev.find((e) => e.is_test);
  check("test event drafted", !!t && !!t.draft, t && t.draft);
  if (t) await api(`/api/events/${t.id}/approve`, { text: t.draft });
  const after = (await (await fetch(M + "/__sent")).json()).length;
  check("test event not sent to Instagram", before === after);

  // 8) pause stops everything
  await api("/api/settings", { mode: "paused" });
  const r = await api(`/api/events/${pending[0] ? pending[0].id : 1}/approve`, { text: "x" });
  check("paused agent refuses to send", r.ok === false);
  await api("/api/settings", { mode: "manual" });

  // 9) token refresh cron
  await fetch(A + "/__scheduled?cron=17+3+*+*+*");
  check("bridge script served", (await (await fetch(A + "/bridge.mjs")).text()).includes("/api/bridge/next"));
  check("installer requires token", (await fetch(A + "/install-mac.sh?t=bad")).status === 403);
  const inst = await (await fetch(A + "/install-mac.sh?t=" + st.setup.bridgeToken)).text();
  check("installer has url+token filled", inst.includes(A) && inst.includes(st.setup.bridgeToken));

  // screenshots
  for (const [h, n] of [["home", "3-home"], ["history", "4-history"], ["style", "5-style"], ["connect", "6-connect"]]) {
    await page.goto(A + "/#" + h); await page.waitForTimeout(900);
    await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
  }
  bridge.kill(); await browser.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
