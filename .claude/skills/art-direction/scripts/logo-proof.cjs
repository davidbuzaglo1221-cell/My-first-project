#!/usr/bin/env node
// Usage: node logo-proof.cjs mark.svg proof.png
// Checks an SVG master is production-clean, then renders a proof sheet to judge by eye.
const fs = require('fs');
const [, , src, out] = process.argv;
if (!src || !out) { console.error('usage: logo-proof.cjs mark.svg proof.png'); process.exit(2); }
const svg = fs.readFileSync(src, 'utf8').replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '');

const faults = [];
const ban = (re, msg) => { if (re.test(svg)) faults.push(msg); };
ban(/<(text|tspan|textPath)[\s>]/, 'live text (convert to outlines)');
ban(/<image[\s>]/, 'embedded bitmap');
ban(/<(linear|radial)Gradient[\s>]/, 'gradient (master must work flat)');
ban(/<filter[\s>]/, 'filter effect');
ban(/stroke\s*[=:]\s*["']?\s*(?!none\b|["'\s])/, 'unexpanded stroke');
ban(/<script[\s>]/, 'script');
if (!/viewBox=/.test(svg)) faults.push('no viewBox');

(async () => {
  const { chromium } = require('playwright');
  const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
  const img = (h, f = '', t = '') => `<img src="${uri}" style="height:${h}px;filter:${f || 'none'};transform:${t || 'none'}">`;
  const cell = (bg, body, label) => `<div class="c" style="background:${bg};color:${bg === '#000' ? '#fff' : '#000'}">${body}<i>${label}</i></div>`;
  const black = 'brightness(0)', white = 'brightness(0) invert(1)';
  const sizes = f => `<div class="r">${[128, 64, 48, 32, 24, 16].map(s => img(s, f)).join('')}</div>`;
  const html = `<style>body{margin:0;width:1200px;display:grid;grid-template-columns:1fr 1fr;font:12px sans-serif}
  .c{height:380px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
  .r{display:flex;gap:28px;align-items:center}i{position:absolute;left:14px;bottom:12px;opacity:.55;font-style:normal}img{max-width:520px;object-fit:contain}</style>
  ${cell('#fff', img(260), 'as drawn')}${cell('#fff', img(260, black), 'flat black')}
  ${cell('#000', img(260, white), 'reversed')}${cell('#fff', img(260, black + ' blur(9px)'), 'blur')}
  ${cell('#fff', img(260, black, 'scaleX(-1)'), 'mirror')}${cell('#fff', sizes(black), '128 64 48 32 24 16 px')}
  ${cell('#000', sizes(white), '128 64 48 32 24 16 px reversed')}${cell('#fff', img(260, black, 'rotate(180deg)'), 'upside down')}`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1520 }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'load' });
  const ok = await p.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth));
  if (!ok) faults.push('SVG does not render');
  await p.screenshot({ path: out, fullPage: true });
  await b.close();
  if (faults.length) { console.error('FAIL: ' + faults.join('; ')); process.exit(1); }
  console.log('Production checks pass. Now look at ' + out);
})();
