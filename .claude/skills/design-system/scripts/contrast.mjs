// WCAG 2.2 contrast checker for design-system themes. No dependencies.
//   node contrast.mjs <theme.json>          -> prints every pair, exit 1 on any failure
// Imported by build.mjs, which refuses to write tokens that fail.

const hex = (h) => {
  const s = h.replace("#", "");
  const full = s.length === 3 ? [...s].map((c) => c + c).join("") : s.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
};
const lum = (h) => {
  const [r, g, b] = hex(h).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// [foreground, background, minimum, why]
export const PAIRS = [
  ["text", "bg", 4.5, "body text"],
  ["text", "surface", 4.5, "body text on cards/lists"],
  ["text", "surface-2", 4.5, "body text on grouped rows"],
  ["text-muted", "bg", 4.5, "secondary text"],
  ["text-muted", "surface", 4.5, "secondary text on cards"],
  ["on-accent", "accent", 4.5, "label on primary button"],
  ["on-accent", "accent-hover", 4.5, "label on hovered button"],
  ["accent-ink", "bg", 4.5, "accent-coloured text, links and icons"],
  ["accent-ink", "surface", 4.5, "accent text on cards"],
  ["focus", "bg", 3, "focus ring"],
  ["focus", "surface", 3, "focus ring on cards"],
  ["border-strong", "surface", 3, "input borders"],
  ["danger", "surface", 4.5, "error text"],
  ["success", "surface", 3, "success icon/state"],
  ["warning", "surface", 3, "warning icon/state"],
];

export function check(theme) {
  const results = [];
  for (const [mode, c] of Object.entries(theme.color)) {
    for (const [fg, bg, min, why] of PAIRS) {
      if (!c[fg] || !c[bg]) {
        results.push({ mode, fg, bg, min, why, value: 0, ok: false, missing: true });
        continue;
      }
      const value = ratio(c[fg], c[bg]);
      results.push({ mode, fg, bg, min, why, value, ok: value >= min });
    }
  }
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync } = await import("node:fs");
  const theme = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const results = check(theme);
  for (const r of results) {
    const mark = r.ok ? "✓" : "✗";
    const val = r.missing ? "חסר" : r.value.toFixed(2);
    console.log(`${mark} ${theme.name}/${r.mode}  ${r.fg} על ${r.bg}  ${val} (מינימום ${r.min})`);
  }
  const bad = results.filter((r) => !r.ok).length;
  console.log(bad ? `✗ ${bad} זוגות לא עומדים בתקן הנגישות` : "✓ כל זוגות הצבע עומדים בתקן WCAG 2.2 AA");
  process.exit(bad ? 1 : 0);
}
