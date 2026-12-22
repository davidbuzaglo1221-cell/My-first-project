// Builds the static site into dist/. Content: content/*.json. Photos: photos/ (every file in photos/work joins the gallery).
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...a) => path.join(root, ...a);
const json = f => JSON.parse(readFileSync(p(f), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const site = json('content/site.json');
const tune = existsSync(p('photos/photos.json')) ? json('photos/photos.json') : {};
const icons = {
  whatsapp: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>',
};

rmSync(p('dist'), { recursive: true, force: true });
for (const d of ['dist/img', 'dist/fonts', '.cache']) mkdirSync(p(d), { recursive: true });

// ---------- photos: one grade for every source, so the set reads as a single shoot
async function graded(file, t) {
  let img = sharp(p('photos', file)).rotate();
  if (t.crop) {
    const m = await sharp(await img.toBuffer()).metadata();
    const [l, tp, w, h] = t.crop; // fractions
    img = sharp(await img.toBuffer()).extract({ left: Math.round(l * m.width), top: Math.round(tp * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) });
  }
  const { exposure = 1, lift = -6, saturation = 0.42 } = t;
  return img
    .modulate({ saturation })
    .recomb([[1.05, 0.02, 0], [0.01, 1.0, 0], [0, 0.02, 0.88]])
    .linear(1.06 * exposure, lift)
    .toBuffer();
}

async function photo(file, widths) {
  const t = tune[file] || {};
  const src = readFileSync(p('photos', file));
  const key = createHash('sha1').update(src).update(JSON.stringify([t, widths, 'g2'])).digest('hex').slice(0, 10);
  const base = file.replace(/\.[^.]+$/, '').replace(/[^\w]+/g, '-');
  const metaFile = p('.cache', `${key}.json`);
  if (!existsSync(metaFile)) {
    const buf = await graded(file, t);
    const m = await sharp(buf).metadata();
    const ws = [...new Set(widths.map(w => Math.min(w, m.width)))];
    for (const w of ws) {
      await sharp(buf).resize(w).webp({ quality: 74, effort: 5 }).toFile(p('.cache', `${key}-${w}.webp`));
    }
    writeFileSync(metaFile, JSON.stringify({ w: m.width, h: m.height, ws }));
  }
  const m = JSON.parse(readFileSync(metaFile, 'utf8'));
  for (const w of m.ws) copyFileSync(p('.cache', `${key}-${w}.webp`), p('dist/img', `${base}-${key}-${w}.webp`));
  const set = m.ws.map(w => `@/img/${base}-${key}-${w}.webp ${w}w`).join(', ');
  return { ...m, set, src: `@/img/${base}-${key}-${m.ws.at(-1)}.webp`, focus: t.focus };
}
const find = name => ['jpg', 'jpeg', 'png', 'webp'].map(e => `${name}.${e}`).find(f => existsSync(p('photos', f)));

const L = [640, 1080, 1600, 2400], M = [480, 800, 1200], S = [480, 820, 1200];
const pics = {};
for (const [k, w] of Object.entries({ hero: L, 'hero-tall': [640, 960, 1300], chair: M, portrait: M, 'service-1': M, 'service-2': M, 'service-3': M, visit: L, 'visit-tall': [640, 960, 1300], stone: [640, 1080, 1800] })) {
  const f = find(k);
  if (f) pics[k] = await photo(f, w);
}
const work = [];
for (const f of readdirSync(p('photos/work')).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort()) work.push({ file: `work/${f}`, ...(await photo(`work/${f}`, S)) });

const pic = (x, { alt = '', sizes = '100vw', cls = '', eager = false, tall } = {}) => {
  if (!x) return `<div class="nophoto ${cls}"></div>`;
  const style = x.focus ? ` style="object-position:${x.focus}"` : '';
  return `<picture class="${cls}">${tall ? `<source media="(max-width:760px)" srcset="${tall.set}" sizes="100vw">` : ''}<img src="${x.src}" srcset="${x.set}" sizes="${sizes}" width="${x.w}" height="${x.h}" alt="${esc(alt)}"${style} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
};

// ---------- fonts and assets
const fdir = 'node_modules/@fontsource';
for (const f of ['bellefair/files/bellefair-hebrew-400-normal', 'bellefair/files/bellefair-latin-400-normal', 'ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-hebrew-300-normal', 'ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-hebrew-400-normal', 'ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-latin-300-normal', 'ibm-plex-sans-hebrew/files/ibm-plex-sans-hebrew-latin-400-normal'])
  copyFileSync(p(fdir, `${f}.woff2`), p('dist/fonts', `${path.basename(f)}.woff2`));
const css = readFileSync(p('src/style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim();
const js = readFileSync(p('src/main.js'), 'utf8');
for (const f of ['icon.png', 'og.jpg']) if (existsSync(p('src', f))) copyFileSync(p('src', f), p('dist', f));

// ---------- page
const phone = site.phone.replace(/\D/g, '').replace(/^0/, '972');
const wa = text => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
const mark = cls => `<span class="mark ${cls}" data-text="${esc(site.brand.toUpperCase())}"><span>${esc(site.brand.toUpperCase())}</span></span>`;

function page(lang) {
  const t = json(`content/${lang}.json`);
  const base = lang === site.languages[0] ? '.' : '..';
  const inspo = !site.galleryIsMyWork;
  const workTitle = inspo ? t.work.titleInspiration : t.work.title;
  const nav = { ...t.nav, work: workTitle };
  const links = Object.entries(nav).map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('');
  const others = site.languages.filter(l => l !== lang).map(l => `<a href="${base}/${l === site.languages[0] ? '' : l + '/'}" lang="${l}">${l === 'he' ? 'עברית' : 'English'}</a>`).join('');
  const first = [t.services.items[0].name, t.book.when.options[0], t.book.time.options[0]];
  const sentence = (a, b, c) => `${t.book.before} ${a}${t.book.between} ${b}${t.book.between} ${c}${t.book.after}`;
  const select = (id, label, options) => `<span class="pick"><span class="pick__text" aria-hidden="true">${esc(options[0])}</span><select id="${id}" aria-label="${esc(label)}">${options.map(o => `<option>${esc(o)}</option>`).join('')}</select></span>`;
  const heroHalf = (n) => `<div class="hero__half hero__half--${n}"${n === 2 ? ' aria-hidden="true"' : ''}>
      ${pic(pics.hero, { eager: true, tall: pics['hero-tall'], cls: 'hero__pic' })}
      <div class="hero__shade"></div>
      <${n === 1 ? 'h1' : 'p'} class="hero__title" lang="en" dir="ltr">${t.hero.title.map(l => `<span>${esc(l)}</span>`).join(' ')}</${n === 1 ? 'h1' : 'p'}>
    </div>`;
  const person = pics.portrait || pics.chair;

  const html = `<!doctype html>
<html lang="${lang}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t.title)}</title>
<meta name="claude:search" content="Hebrew landing page for a men's barber brand, David Barber. Dark, cinematic, editorial: services, style gallery, how a visit works, and a booking sentence that opens WhatsApp.">
<meta name="description" content="${esc(t.description)}">
<meta name="theme-color" content="#000000">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:type" content="website">
${site.url ? `<link rel="canonical" href="${site.url}${lang === site.languages[0] ? '' : lang + '/'}"><meta property="og:image" content="${site.url}og.jpg">` : ''}
<link rel="icon" href="@/icon.png"><link rel="apple-touch-icon" href="@/icon.png">
<link rel="preload" href="@/fonts/bellefair-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
</head>
<body>
<a class="skip" href="#about">${esc(t.skip)}</a>
<header class="top">
  <a class="top__logo" href="#top" aria-label="${esc(site.brand)}">${mark('')}</a>
  <nav class="top__nav">${links}${others}</nav>
  <button class="top__menu" type="button" aria-haspopup="dialog">${esc(t.menu)}</button>
</header>
<dialog class="menu" aria-label="${esc(t.menu)}">
  <button class="menu__close" type="button">${esc(t.close)}</button>
  <nav>${links}${others}</nav>
</dialog>
<main>
  <section class="hero" id="top">
    ${heroHalf(1)}${heroHalf(2)}
    <div class="hero__foot">
      <p>${esc(t.hero.sub)}</p>
      <a class="btn" href="#book" lang="en" dir="ltr">${esc(t.hero.cta)}</a>
    </div>
  </section>

  <section class="about" id="about">
    <div class="about__pic cut">${pic(person, { sizes: '(max-width:760px) 100vw, 45vw' })}</div>
    <div class="about__text">
      <h2>${esc(t.about.title)}</h2>
      <p class="lead">${esc(t.about.lead)}</p>
      <p>${esc(t.about.body)}</p>
    </div>
  </section>

  <section class="services" id="services">
    <h2>${esc(t.services.title)}</h2>
    <ul>
      ${t.services.items.map((s, i) => `<li class="service${i ? '' : ' is-on'}">
        <div class="service__pic">${pic(pics[`service-${i + 1}`], { sizes: '(max-width:760px) 100vw, 42vw' })}</div>
        <div class="service__text">
          <h3>${esc(s.name)}</h3>
          <p>${esc(s.text)}</p>
          ${s.price ? `<p class="service__price">${esc(s.price)}</p>` : ''}
          <a class="line" href="#book" data-service="${i}" aria-label="${esc(`${t.services.book}: ${s.name}`)}">${esc(t.services.book)}</a>
        </div>
      </li>`).join('')}
    </ul>
  </section>

  <section class="work" id="work">
    <div class="work__head">
      <h2>${esc(workTitle)}</h2>
      ${inspo ? `<p>${esc(t.work.note)}</p>` : ''}
      <div class="work__nav"><button type="button" data-move="-1" aria-label="${esc(t.work.prev)}"><svg viewBox="0 0 40 12" aria-hidden="true"><path d="M0 6h38M33 1l5 5-5 5"/></svg></button><button type="button" data-move="1" aria-label="${esc(t.work.next)}"><svg viewBox="0 0 40 12" aria-hidden="true"><path d="M40 6H2M7 1L2 6l5 5"/></svg></button></div>
    </div>
    <div class="strip" tabindex="0" role="region" aria-label="${esc(workTitle)}">
      ${work.map(w => `<figure style="--r:${(w.w / w.h).toFixed(3)}">${pic(w, { alt: tune[w.file]?.alt?.[lang] || t.work.alt, sizes: '(max-width:760px) 80vw, 45vw' })}</figure>`).join('')}
    </div>
  </section>

  <section class="visit" id="visit">
    ${pic(pics.visit, { cls: 'visit__pic', tall: pics['visit-tall'] })}
    <div class="visit__in">
      <h2>${esc(t.visit.title)}</h2>
      <ol>${t.visit.steps.map(s => `<li><h3>${esc(s.name)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
    </div>
  </section>

  <section class="book" id="book">
    ${pic(pics.stone, { cls: 'book__pic' })}
    <div class="book__in">
      <h2>${esc(t.book.title)}</h2>
      <p class="book__say" data-before="${esc(t.book.before)}" data-between="${esc(t.book.between)}" data-after="${esc(t.book.after)}">${esc(t.book.before)} <span class="nb">${select('b-service', t.book.serviceLabel, t.services.items.map(s => s.name))}${esc(t.book.between)}</span> <span class="nb">${select('b-when', t.book.when.label, t.book.when.options)}${esc(t.book.between)}</span> <span class="nb">${select('b-time', t.book.time.label, t.book.time.options)}${esc(t.book.after)}</span></p>
      <a class="btn btn--wa" id="wa" data-phone="${phone}" href="${esc(wa(sentence(...first)))}" target="_blank" rel="noopener">${icons.whatsapp}${esc(t.book.cta)}</a>
      <p class="book__hint">${esc(t.book.hint)}</p>
    </div>
  </section>
</main>
<footer class="foot">
  ${mark('mark--big')}
  <div class="foot__row">
    ${site.instagram ? `<a href="https://instagram.com/${esc(site.instagram)}" target="_blank" rel="noopener">${esc(t.footer.instagram)}</a>` : `<span>${esc(t.footer.instagram)}, ${esc(t.footer.soon)}</span>`}
    <a href="${wa('')}" target="_blank" rel="noopener">${esc(t.footer.whatsapp)}</a>
    ${site.phone ? `<a href="tel:+${phone}" dir="ltr">${esc(site.phone)}</a>` : ''}
    ${site.email ? `<a href="mailto:${esc(site.email)}" dir="ltr">${esc(site.email)}</a>` : ''}
    ${site.address ? `<span>${esc(site.address)}</span>` : ''}
  </div>
  ${tune.credits ? `<p class="foot__credits">${esc(t.footer.credits)}: <bdi>${esc(tune.credits)}</bdi></p>` : ''}
</footer>
<a class="dock" href="#book">${esc(t.nav.book)}</a>
<script>${js}</script>
</body>
</html>`;
  const out = lang === site.languages[0] ? 'dist/index.html' : `dist/${lang}/index.html`;
  mkdirSync(path.dirname(p(out)), { recursive: true });
  writeFileSync(p(out), html.replaceAll('@/', `${base}/`));
  console.log(out, Math.round(statSync(p(out)).size / 1024) + 'KB', `gallery: ${work.length}`);
}
for (const l of process.env.LANGS ? process.env.LANGS.split(',') : site.languages) page(l);
