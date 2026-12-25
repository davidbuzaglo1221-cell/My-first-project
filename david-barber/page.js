const PHONE = '972503383895';
const FIRST = 10, LAST = 20;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const root = document.documentElement, clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)), seg = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
if (!calm) root.classList.add('live');
const esc = t => t.replaceAll('"', '&quot;');
// the works live in one round lit mirror, like the one on David's wall. Add a line to works.js and the mirror gets one more turn
$('.more').insertAdjacentHTML('beforebegin', `<div class="mirror" style="--n:${WORKS.length}"><div class="turnpin"><i class="dim"></i><div class="orb"><i class="halo"></i><div class="disc">${WORKS.map((w, i) => `<button class="face-of" style="order:${i*2}" data-view="${i}" aria-label="להגדיל: ${esc(w.kind)}"><img src="${w.photo}" width="1200" height="1200" alt="${esc(w.alt)}" loading="lazy" style="${w.crop ? `object-position:${w.crop}` : ''}">${w.video ? '<i class="play"></i>' : ''}<b class="plate">${w.kind}</b></button>`).join('')}<i class="shine"></i></div></div><div class="told-by">${WORKS.map((w, i) => `<div class="word-of" style="order:${i*2+1}"><h3>${w.side || w.kind}</h3><p class="line">${w.line}</p>${w.side ? `<b>${w.kind}</b>` : ''}</div>`).join('')}</div></div></div>`);
const put = (e, k, v) => e.style.setProperty(k, v.toFixed(4)), W = () => innerWidth;
const track = e => () => { const b = e.getBoundingClientRect(), h = e.querySelector('.hero,.pin').offsetHeight; return clamp(-b.top / (b.height - h)); };
const enter = (e, a, b) => () => { const t = e.getBoundingClientRect().top / innerHeight; return clamp((a - t) / (a - b)); };
const scenes = [], scene = (goal, draw) => scenes.push({ goal, draw, at: null });
// plays by itself once its place is on screen and then stays finished: a fast scroll never finds it half-way or folding back
const once = (e, a, draw) => scenes.push({ e, slow: 170, draw, at: null, goal() { return this.done ||= e.getBoundingClientRect().top < innerHeight * a ? 1 : 0; } });
const hero = $('.hero'), hello = $('.open'), beats = $$('#feel li'), hour = $('.hour');
if (!calm) {
scene(track($('#top')), p => {
const out = seg(p, .12, .42); put(hero, '--p', p); put(hero, '--out', out); put(hero, '--say', seg(p, .5, .78));
hello.style.visibility = $('.quick').style.visibility = out > .98 ? 'hidden' : ''; $('.quick').style.opacity = 1 - out;
});
// the light goes down, the mirror lights up, and every turn of it shows the next haircut
const mirror = $('.mirror'), disc = $('.disc'), faces = $$('.face-of'), tells = $$('.word-of'), N = faces.length;
let facing = -1; const face = i => { if (i === facing) return; facing = i; [faces, tells].forEach(set => set.forEach((e, n) => e.classList.toggle('on', n === i))); }; face(0);
scene(() => { const b = mirror.getBoundingClientRect(); return clamp(-b.top / (b.height - $('.turnpin').offsetHeight)); }, p => {
const s = clamp((p - .06) / .86) * N, k = Math.round(s), d = (s - k) / .19, turning = k > 0 && k < N && Math.abs(d) < 1, a = turning ? (d < 0 ? 1 : -1) * 90 * seg(1 - Math.abs(d), 0, 1) : 0;
face(Math.min(N - 1, Math.floor(s))); put(disc, '--a', a); put(mirror, '--w', 1 - clamp(Math.abs(a) / 50)); mirror.classList.toggle('night', p > .012 && p < .95);
});
scene(enter($('#cut'), .75, .12), p => put($('.slice'), '--v', p));
// the working day: 10:00 to 20:00 while scrolling, the room gets dark with it
scene(track($('#feel')), p => {
put($('.dusk'), '--d', seg(p, .15, .92));
const q = Math.round(p * (LAST - FIRST) * 4) / 4; hour.textContent = `${FIRST + Math.floor(q)}:${String(q % 1 * 60).padStart(2, '0')}`;
beats.forEach((b, i) => { const at = p * 3 - i; put(b, '--t', (i ? seg(at, .02, .16) : 1) * (i < 2 ? 1 - seg(at, .86, 1) : 1)); });
});
once($('.seal'), .8, p => put($('.seal'), '--k', p));
once($('#way'), .65, p => put($('#way'), '--k', p));
once($('.closed'), .85, p => put($('.closed'), '--v', p));
}
let busy = false, before = 0;
function glide(now) {
const dt = Math.min(now - before, 60), k = 1 - Math.exp(-dt / 85); before = now; let moving = false;
const goals = scenes.map(s => s.goal());
scenes.forEach((s, i) => { const g = goals[i], n = s.at === null || Math.abs(g - s.at) < .0004 ? g : s.at + (g - s.at) * (s.slow ? 1 - Math.exp(-dt / s.slow) : k); if (n !== s.at) { s.at = n; s.draw(n); } if (n !== g) moving = true; });
root.classList.toggle('past', scrollY > innerHeight * .19);
if (moving) requestAnimationFrame(glide); else busy = false;
}
const wake = () => { if (!busy) { busy = true; before = performance.now() - 16; requestAnimationFrame(glide); } };
const measure = () => { if (!calm) { scenes.forEach(s => s.at = null); } wake(); };
addEventListener('scroll', wake, { passive: true }); measure(); document.fonts?.ready.then(measure);
let wide = W(); addEventListener('resize', () => { if (W() !== wide || matchMedia('(hover:hover)').matches) { wide = W(); measure(); } });
function choose() {
const r = $('[name=what]:checked'), i = $$('[name=what]').indexOf(r);
$$('.stage img').forEach((p, n) => p.classList.toggle('on', n === i));
$('#line').textContent = r.dataset.line; $('#go').textContent = r.dataset.go; $('#go').dataset.open = r.value;
$('#price').href = `https://wa.me/${PHONE}?text=` + encodeURIComponent(`היי דוד, כמה עולה ${r.value}?`);
}
// "haircut and beard" and the shampoo line are here from the first moment. When they came with the prices, the page jumped under the finger
$('.pick label').insertAdjacentHTML('afterend', '<label><input type="radio" name="what" value="תספורת וזקן" data-go="לקבוע תור" data-line="ראש וזקן באותה ישיבה.">תספורת וזקן</label>');
$('.stage img').insertAdjacentHTML('afterend', '<img src="shears.avif" alt="" loading="lazy">');
$('.pick fieldset').insertAdjacentHTML('afterend', '<p class="wash">חפיפה כלולה בכל תספורת.</p>');
$('.pick fieldset').addEventListener('change', choose); choose();
$$('[data-open]').forEach(b => b.onclick = () => openDiary(b.dataset.open));
const view = $('#view'), shots = $$('[data-view]'), big = $$('.big img');
let at = 0, face = 0;
function show(i) {
at = (i + shots.length) % shots.length; const src = shots[at].querySelector('img'), b = big[face = 1 - face];
b.src = src.currentSrc || src.src; b.alt = src.alt; b.classList.add('on'); big[1 - face].classList.remove('on');
const film = $('.big video'), clip = WORKS[at].video; film.pause(); film.hidden = !clip; if (clip) { film.src = clip; film.poster = b.src; film.play().catch(() => {}); } else film.removeAttribute('src');
$('.tell p').textContent = shots[at].querySelector('.plate').textContent + ', ' + (at + 1) + ' מתוך ' + shots.length;
}
shots.forEach((b, i) => b.onclick = () => { show(i); view.showModal(); });
view.addEventListener('close', () => $('.big video').pause());
$('#prev').onclick = () => show(at - 1); $('#nextp').onclick = () => show(at + 1); $('#hide').onclick = () => view.close();
$('#want').onclick = () => { view.close(); openDiary(shots[at].querySelector('.plate').textContent); };
view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at + 1); if (e.key === 'ArrowRight') show(at - 1); });
let from = null;
view.addEventListener('pointerdown', e => { from = e.target.matches('video') ? null : e.clientX; }); view.addEventListener('pointerup', e => { const d = e.clientX - from; if (from !== null && Math.abs(d) > 45) show(at + (d > 0 ? 1 : -1)); from = null; });
// it leaves at once, and comes back only when the scrolling rests, so a fast scroll does not make it jump in and out
let rest; const ready = () => { clearTimeout(rest); if (seen.size) $('#bar').classList.remove('on'); else rest = setTimeout(() => $('#bar').classList.add('on'), 220); };
addEventListener('scroll', () => { if (!$('#bar').classList.contains('on')) ready(); }, { passive: true });
const seen = new Set(), watch = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); ready(); }, { rootMargin: '-30px 0px -60px' });
[$('.more .btn'), $('.pick .acts'), $('#book .acts'), $('footer [href*=wa]'), ...(calm ? [$('.open .acts')] : [])].forEach(e => watch.observe(e));
// share the page itself on phones that can, otherwise the link opens WhatsApp
$('#pass').addEventListener('click', e => { if (navigator.share) { e.preventDefault(); navigator.share({ title: 'David Barber', text: 'זה הספר שלי:', url: document.querySelector('[rel=canonical]').href }).catch(() => {}); } });
// Moovit on a phone: open the app itself, already on the route to the shop. Whoever does not have it gets a line with the same route in the browser
const bus = $('#way [href*=moovit]'), site = bus.href, droid = /Android/.test(navigator.userAgent);
if (droid || /iPhone|iPad/.test(navigator.userAgent)) {
const route = `directions?dest_lat=31.9586924&dest_lon=34.8052746&dest_name=${encodeURIComponent('סמילנסקי 12, ראשון לציון')}&auto_run=true&partner_id=david-barber`;
bus.href = droid ? `intent://${route}#Intent;scheme=moovit;package=com.tranzmate;S.browser_fallback_url=${encodeURIComponent(site)};end` : `moovit://${route}`;
bus.removeAttribute('target');
bus.addEventListener('click', () => setTimeout(() => bus.parentNode.insertAdjacentHTML('afterend', `<li><a href="${esc(site)}" target="_blank" rel="noopener">אין לך Moovit? המסלול נפתח גם בדפדפן</a></li>`), 1200), { once: true });
}
