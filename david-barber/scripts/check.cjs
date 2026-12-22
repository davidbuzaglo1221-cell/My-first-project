// Real-browser check of dist/: screenshots on phone and desktop, plus behaviour. Usage: node scripts/check.cjs [shots-dir]
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../dist'), out = process.argv[2] || path.join(__dirname, '../shots');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/') || (fs.existsSync(f) && fs.statSync(f).isDirectory())) f = path.join(f, 'index.html'); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(b); }); });
const ok = [], bad = [], is = (n, v) => (v ? ok : bad).push(n);
async function run(browser, name, opts) {
  const p = await (await browser.newContext(opts)).newPage();
  p.on('pageerror', e => bad.push(`${name} error ${e.message}`));
  p.on('response', r => { if (r.status() >= 400) bad.push(`${name} ${r.status()} ${r.url()}`); });
  await p.goto(`http://localhost:4180/`); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/${name}-0-cut.png` });
  await p.waitForTimeout(1700);
  await p.screenshot({ path: `${out}/${name}-1-hero.png` });
  is(`${name} hero settles`, await p.evaluate(() => document.querySelector('.hero').classList.contains('is-whole')));
  is(`${name} no sideways overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const h = await p.evaluate(() => innerHeight), full = await p.evaluate(() => document.body.scrollHeight);
  let i = 2;
  for (let y = h * .9; y < full; y += h * .9) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(i === 2 ? 1700 : 900); await p.screenshot({ path: `${out}/${name}-${i++}.png` }); }
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${name}-end.png` });
  is(`${name} all images load`, await p.evaluate(async () => { const a = [...document.images]; a.forEach(x => x.loading = 'eager'); await Promise.all(a.map(x => x.decode().catch(() => {}))); return a.every(x => x.naturalWidth); }));
  // booking
  await p.evaluate(() => document.querySelector('[data-service="1"]').click());
  await p.selectOption('#b-when', { index: 1 }); await p.selectOption('#b-time', { index: 2 });
  const m = await p.evaluate(() => ({ url: decodeURIComponent(document.querySelector('#wa').href), say: [...document.querySelectorAll('.pick__text')].map(x => x.textContent) }));
  is(`${name} message equals sentence`, m.say.every(s => m.url.includes(s))); console.log(name, m.url);
  if (name.startsWith('phone')) {
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
    await p.click('.top__menu'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}-menu.png` });
    await p.click('.menu a[href="#services"]'); await p.waitForTimeout(1300);
    is(`${name} menu navigates`, await p.evaluate(() => !document.querySelector('.menu').open && Math.abs(document.querySelector('#services').getBoundingClientRect().top) < 60));
    is(`${name} booking bar shows`, await p.evaluate(() => document.querySelector('.dock').classList.contains('is-on')));
    is(`${name} tap targets 40px+`, await p.evaluate(() => [...document.querySelectorAll('a,button')].filter(x => x.offsetParent && !x.matches('.skip')).every(x => { const r = x.getBoundingClientRect(); return r.height >= 40 || !r.width; })));
  } else {
    await p.hover('.service:nth-child(3)'); is(`${name} service photo follows`, await p.evaluate(() => document.querySelector('.service:nth-child(3)').classList.contains('is-on')));
    await p.evaluate(() => document.querySelector('#work').scrollIntoView({ behavior: 'instant' })); await p.click('[data-move="1"]'); await p.waitForTimeout(900);
    is(`${name} gallery moves`, await p.evaluate(() => Math.abs(document.querySelector('.strip').scrollLeft) > 200));
  }
}
(async () => {
  await new Promise(r => srv.listen(4180, r));
  const b = await chromium.launch();
  await Promise.all([run(b, 'phone', { ...devices['iPhone 14'], defaultBrowserType: undefined, deviceScaleFactor: 1.5 }), run(b, 'desk', { viewport: { width: 1440, height: 900 } }),
    (async () => { for (const [w, h] of [[360, 640], [430, 932], [820, 1180], [1920, 1080], [844, 390]]) { const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); await p.goto('http://localhost:4180/'); await p.waitForTimeout(700); is(`${w} no overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: `${out}/size-${w}.png` }); await p.close(); } })()]);
  await b.close(); srv.close();
  console.log(`passed ${ok.length}`, bad.length ? 'FAILED:\n' + bad.join('\n') : 'all good'); process.exit(bad.length ? 1 : 0);
})();
