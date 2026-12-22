// אורז את העמוד לקובץ אחד שנפתח בלחיצה: node build.mjs
import { readFileSync as r, writeFileSync as w, mkdirSync } from 'node:fs';
process.chdir(import.meta.dirname);
const css = r('style.css', 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${r(f).toString('base64')})`);
const html = r('index.html', 'utf8').replace(/src="(img\/[^"]+)"/g, (_, f) => `src="data:image/jpeg;base64,${r(f).toString('base64')}"`).replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${r(f, 'utf8')}</script>`);
mkdirSync('dist', { recursive: true }); w('dist/barber.html', html);
