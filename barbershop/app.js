(() => {
  const S = window.SHOP, $ = s => document.querySelector(s), root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  document.querySelectorAll('[data-name]').forEach(e => e.textContent = S.name);

  // ---------- תפריט ----------
  const price = s => s.price == null ? S.noPrice : `${s.price} ₪`;
  let pick = S.services[0];
  S.services.forEach((s, i) => {
    const l = document.createElement('label'); l.className = 'row';
    l.innerHTML = `<input type="radio" name="service"><b></b><bdi dir="rtl"></bdi><small></small>`;
    const [inp, b, p, n] = l.children; inp.value = s.id; inp.checked = !i; b.textContent = s.name; p.textContent = price(s); p.classList.toggle('none', s.price == null); n.textContent = s.note;
    $('#rows').append(l);
  });
  const sum = () => { $('#sum').textContent = `${pick.name}, ${price(pick)}`; };
  sum();
  $('#rows').addEventListener('change', e => { pick = S.services.find(s => s.id === e.target.value); sum(); $('#end').textContent = ''; $('#done').hidden = false; if (on && active === 'menu') show('menu', true); });
  $('#pick').addEventListener('submit', e => { e.preventDefault(); $('#end').textContent = `בחרת ${pick.name}. זו הדגמה בלבד: לא נקבע תור, לא נשלחו פרטים ולא בוצע תשלום.`; $('#end').scrollIntoView({ block: 'nearest' }); });

  // ---------- צורות על מפת האורכים ----------
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function textMask(txt, cx, cy, maxW, maxH) {
    const { gw, gh, cell } = Hair.grid, c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d', { willReadFrequently: true });
    const f = z => `700 ${z}px Plex, Heebo, Arial`; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = f(100); let m = x.measureText(txt);
    const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, z = 100 * Math.min(maxW / cell / w, maxH / cell / h);
    x.font = f(z); m = x.measureText(txt); x.fillStyle = '#fff';
    x.fillText(txt, cx / cell + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, cy / cell + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const d = x.getImageData(0, 0, gw, gh).data, a = new Float32Array(gw * gh); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; return a;
  }
  function blur(src, r) {
    const { gw, gh } = Hair.grid; r = Math.max(1, Math.round(r)); let a = src, k = 2 * r + 1;
    for (let p = 0; p < 2; p++) for (const [n, m, s, t] of [[gh, gw, 1, gw], [gw, gh, gw, 1]]) {
      const o = new Float32Array(a.length);
      for (let j = 0; j < n; j++) { let q = 0; const at = i => a[j * t + Math.min(m - 1, Math.max(0, i)) * s]; for (let i = -r; i <= r; i++) q += at(i); for (let i = 0; i < m; i++) { o[j * t + i * s] = q / k; q += at(i + r + 1) - at(i - r); } } a = o;
    } return a;
  }
  function build(fn, txt) {
    const { gw, gh, cell } = Hair.grid, o = new Float32Array(gw * gh); let T, B;
    if (txt) { T = textMask(...txt); B = blur(T, (innerWidth < 900 ? 8 : 15) / cell); }
    for (let i = 0, y = 0; y < gh; y++) for (let x = 0; x < gw; x++, i++) { let v = fn(x * cell, y * cell); if (T) v *= (1 - T[i]) * (1 - .45 * ss(0, .3, B[i])); o[i] = v; }
    return o;
  }

  const base = { whorl: [.62, .3], swirl: 1.05, comb: [-.92, .38], combW: 0, max: 270, wave: 1.25, curl: .02, clump: .16, gloss: .7, a: [.004, .0035, .0035], b: [.034, .017, .011], spec: [.95, .76, .6], scalp: [.045, .04, .041] };
  const P = o => ({ ...structuredClone(base), ...o });
  const looks = {
    cut: {}, beard: { curl: .3, max: 130, b: [.07, .03, .015] },
    wash: { curl: .04, clump: .62, gloss: 1, wave: 1.7, spec: [.8, .92, 1], b: [.03, .026, .028] }, only: { curl: .8, clump: .4, max: 84, b: [.11, .042, .017], gloss: .45 },
  };
  let V, cache = {};
  function scenes() {
    const { W, H } = Hair.grid, wide = W >= 900, s = innerHeight, k = wide ? Math.min(1.25, W / 1280) : Math.min(.72, W / 560);
    const he = Math.max(s, 540) - document.querySelector('.hero-foot').offsetHeight;
    // קצה טבעי ולא קו ישר: גלים נמוכים שמזיזים את גבול השיער
    const wob = v => Math.sin(v * .011 + 1) * .5 + Math.sin(v * .027 + 2.2) * .3 + Math.sin(v * .061) * .2;
    // האזור שבו השיער נשאר: בדסקטופ צד שמאל, בנייד החלק העליון. כל השאר מגולח ושייך לטקסט.
    const zone = (x, y, h) => wide ? 1 - ss(W * .36, W * .47, x + wob(y) * W * .022) : 1 - ss(s * (h - .13), s * (h - .02), y + wob(x) * 9);
    const cx = wide ? W * .205 : W / 2, body = wide ? s : s * .46;
    V = {
      hero: () => [build((x, y) => 1 - ss(he - (wide ? 110 : 84), he - 12, y + wob(x) * (wide ? 14 : 8)), ['נקי.', W / 2, wide ? he * .5 : he * .5 + 6, W * (wide ? .74 : .86), he * (wide ? .66 : .6)]), P({ max: 300 * k, combW: .86, whorl: [.5, -.6] })],
      grow: () => [build((x, y) => zone(x, y, .46)), P({ max: 270 * k, whorl: wide ? [.2, .48] : [.5, .2], swirl: 1.28, wave: .8, clump: .2 })],
      fade: () => [build((x, y) => zone(x, y, .52) * (1 - ss(.16, .9, y / body) * .99)), P({ max: 170 * k, combW: .9, comb: [-.18, 1], wave: .7, clump: .1, gloss: .8 })],
      line: () => [build((x, y) => {
        const u = x / (wide ? W * .43 : W), v = y / body, edge = .8 - .62 * Math.pow(Math.abs(u - .46), 1.8), cut = Math.abs(v - (.6 - .36 * u)) * body;
        return zone(x, y, .6) * (1 - ss(edge - .012, edge, v)) * (.3 - .1 * ss(edge - .4, edge, v)) * ss(wide ? 4 : 2.5, wide ? 6.5 : 4.5, cut);
      }), P({ max: 120 * k, combW: .9, comb: [-.12, 1], wave: .4, clump: .1, gloss: .55 })],
      menu: () => { const m = looks[pick.id] || {}, h = .4; return [build((x, y) => zone(x, y, h), [pick.word || String(pick.price), cx, wide ? s * .52 : s * .205 + 10, wide ? W * .31 : W * .76, wide ? s * .36 : s * .19]), P({ combW: .8, ...m, max: (m.max || 260) * k, whorl: [.2, -.4] })]; },
    };
    cache = {};
  }
  let on = false, active = '';
  function show(id, force, instant) {
    if (id === active && !force) return; active = id; const pl = $('#plate').classList; pl.toggle('on', id !== 'hero'); pl.toggle('menu-on', id === 'menu'); const key = id === 'menu' ? id + pick.id : id;
    const [m, p] = cache[key] ||= V[id](); Hair.scene(m, p, instant);
  }
  const secs = [...document.querySelectorAll('[data-scene]')];
  const which = () => { let r = secs[0]; for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * .55) r = s; return r.dataset.scene; };

  // ---------- מכונת הגילוח של המבקר ----------
  const GUARD = { 0: 0, 1: .1, 2: .24, 4: .46 }; let guard = 0, prev = null, ang = 0, best = -1; const blade = $('#blade');
  $('.guards').addEventListener('change', e => { guard = GUARD[e.target.value]; });
  function move(e) {
    const mouse = e.pointerType === 'mouse', x = e.clientX, y = e.clientY; if (!mouse && !prev) return;
    if (prev) {
      const dx = x - prev.x, dy = y - prev.y, l = Math.hypot(dx, dy); if (l < 2) return;
      if (l < 400 && (mouse || active === 'hero')) Hair.cut(prev.x, prev.y, x, y, innerWidth < 900 ? 30 : 38, guard);
      if (mouse) { const over = Hair.at(x + dx / l * 45, y + dy / l * 45) > .15 || Hair.at(x, y) > .15; let t = Math.atan2(dy, dx) + Math.PI / 2, d = ((t - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI; ang += d * Math.min(1, l / 30); blade.style.opacity = over && !reduce ? 1 : 0; blade.style.transform = `translate(${x}px,${y}px) rotate(${ang}rad)`; }
    }
    prev = { x, y }; Hair.light(innerWidth * .15 + x * .7, innerHeight * .02 + y * .45);
  }
  function wire() {
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') prev = e.target.closest('.hero') && !e.target.closest('a,label') ? { x: e.clientX, y: e.clientY } : null; });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') prev = null; });
    document.addEventListener('pointerleave', () => { prev = null; blade.style.opacity = 0; });
    let q = 0; addEventListener('scroll', () => { if (q) return; q = requestAnimationFrame(() => { q = 0; show(which()); if (matchMedia('(pointer:coarse)').matches) Hair.light(innerWidth * (.5 + .4 * Math.sin(scrollY / 260)), innerHeight * .12); }); }, { passive: true });
    let w = innerWidth, h = innerHeight, t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth === w && Math.abs(innerHeight - h) < 130 && innerWidth < 900) return; w = innerWidth; h = innerHeight; Hair.resize(); scenes(); show(which(), true, true); }, 160); });
  }
  const pct = $('#pct');
  const onTick = () => { if (active !== 'hero') return; const v = Math.round(Hair.shaved() * 100); if (v === best) return; best = v; pct.textContent = !entered || v < 2 ? '' : v > 80 ? 'קירח. תן לו רגע לצמוח.' : `ירדו ${v}%`; };
  let entered = false;

  async function start() {
    root.classList.add('gl'); $('.play').hidden = false;
    try { if (!Hair.init($('#hair'), { reduce, onTick, onRestore: () => { scenes(); show(which(), true, true); } })) throw 0; } catch (e) { root.classList.remove('gl'); $('.play').hidden = true; if (e) console.error(e); return; }
    await Promise.race([Promise.all([document.fonts.load('700 40px Plex', 'נקי'), document.fonts.load('700 40px Plex', '80.')]), new Promise(r => setTimeout(r, 1500))]);
    Hair.resize(); scenes(); on = true; const id = which();
    if (id === 'hero' && !reduce) { const [m, p] = cache.hero = V.hero(), h = innerHeight - $('.hero-foot').offsetHeight, plain = build((x, y) => 1 - ss(h - 100, h - 12, y)); active = 'hero'; Hair.scene(plain, p, true); setTimeout(() => active === 'hero' && Hair.scene(m, p), 350); }
    else show(id, true, true);
    setTimeout(() => entered = true, 2600); wire();
  }
  start();
})();
