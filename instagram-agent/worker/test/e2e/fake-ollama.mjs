// Stand-in for Ollama's /api/chat used only when no real model is installed. Returns realistic structured output.
import http from "node:http";
http.createServer(async (req, res) => {
  let b = ""; for await (const c of req) b += c;
  if (req.url === "/api/tags") { res.end(JSON.stringify({ models: [{ name: "fake:latest" }] })); return; }
  const j = JSON.parse(b); const last = j.messages.at(-1).content;
  let out = { intent: "other", reply: "תודה אחי, מעריך", needs_human: false, confidence: 0.85 };
  if (/כמה|מחיר/.test(last)) out = { intent: "price", reply: last.includes("תגובה פומבית") ? "שלחתי לך בפרטי אחי" : "תספורת 80 ₪, עם זקן 110 ₪. איזה יום נוח לך?", private_message: "תספורת 80 ₪, עם זקן 110 ₪. כתוב לי איזה יום נוח לך ואסדר לך", needs_human: false, confidence: 0.9 };
  if (/מחר|מקום/.test(last)) out = { intent: "booking", reply: "יש לי מקום מחר ב-17:00", needs_human: false, confidence: 0.8 };
  if (/סטורי/.test(last)) out = { intent: "story_reaction", reply: "תודה אחי, שמח שאהבת", needs_human: false, confidence: 0.9 };
  res.end(JSON.stringify({ message: { role: "assistant", content: JSON.stringify(out) } }));
}).listen(11435, () => console.log("fake ollama on 11435"));
