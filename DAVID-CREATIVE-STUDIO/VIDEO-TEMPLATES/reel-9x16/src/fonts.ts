import { staticFile, continueRender, delayRender } from "remotion";
const faces: [string, string, string][] = [
  ["Frank Ruhl Libre", "fonts/frank-ruhl-libre-hebrew-900-normal.woff2", "900"],
  ["Heebo", "fonts/heebo-hebrew-800-normal.woff2", "800"],
  ["Heebo", "fonts/heebo-hebrew-400-normal.woff2", "400"],
];
let loaded = false;
export const loadFonts = () => {
  if (loaded || typeof document === "undefined") return;
  loaded = true;
  const h = delayRender("fonts");
  Promise.all(faces.map(([f, src, w]) => new FontFace(f, `url(${staticFile(src)})`, { weight: w }).load().then((ff) => document.fonts.add(ff))))
    .then(() => continueRender(h))
    .catch(() => continueRender(h));
};
export const SERIF = "'Frank Ruhl Libre', serif";
export const SANS = "Heebo, sans-serif";
export const GOLD = "#C9A15C";
export const IVORY = "#EFE9DC";
