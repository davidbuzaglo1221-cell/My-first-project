export interface KeywordRule {
  word: string;      // what people comment, e.g. "תספורת"
  reply: string;     // short public reply under the comment
  message: string;   // the private message they get (David's exact text, the AI does not change it)
  goal: string;      // what the follow-up chat should aim for (the AI continues from here)
}

const norm = (t: string) =>
  t.toLowerCase().replace(/[\u0591-\u05C7]/g, "").replace(/["'״׳`]/g, "").replace(/\s+/g, " ").trim();

/** Whole-word match, Hebrew and English, ignores niqqud, quotes and case. Hebrew prefixes ו/ה/ב/ל/ש allowed. */
export function matchKeyword(text: string, rules: KeywordRule[]): KeywordRule | null {
  const t = " " + norm(text).replace(/[^\p{L}\p{N} ]/gu, " ") + " ";
  for (const r of rules) {
    const w = norm(r.word);
    if (!w) continue;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`[ ](?:[והבלשמכ]{0,2})${esc}[ ]`, "u").test(t)) return r;
  }
  return null;
}
