const PHONE = '972503383895';
const FIRST = 10, LAST = 20;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const root = document.documentElement, clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)), seg = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
if (!calm) root.classList.add('live');
const esc = t => t.replaceAll('"', '&quot;');
$('.more').insertAdjacentHTML('beforebegin', WORKS.map((w, i) => `<figure class="work ${['one', 'two', 'three'][i % 3]}">${w.side ? `<h3>${w.side}</h3>` : ''}<button class="pic" data-view="${i}" aria-label="להגדיל: ${esc(w.kind)}"><span class="mat"><img src="${w.photo}" width="840" height="840" alt="${esc(w.alt)}" loading="lazy">${w.video ? '<i class="play"></i>' : ''}</span><b class="plate">${w.kind}</b></button><figcaption class="line">${w.line}</figcaption></figure>`).join(''));
const put = (e, k, v) => e.style.setProperty(k, v.toFixed(4)), W = () => innerWidth;
const track = e => () => { const b = e.getBoundingClientRect(), h = e.querySelector('.hero,.pin').offsetHeight; return clamp(-b.top / (b.height - h)); };
const enter = (e, a, b) => () => { const t = e.getBoundingClientRect().top / innerHeight; return clamp((a - t) / (a - b)); };
const scenes = [], scene = (goal, draw) => scenes.push({ goal, draw, at: null });
const hero = $('.hero'), hello = $('.open'), beats = $$('#feel li'), hour = $('.hour');
if (!calm) {
scene(track($('#top')), p => {
const out = seg(p, .12, .42); put(hero, '--p', p); put(hero, '--out', out); put(hero, '--say', seg(p, .5, .78));
hello.style.visibility = $('.quick').style.visibility = out > .98 ? 'hidden' : ''; $('.quick').style.opacity = 1 - out;
});
scene(enter($('#cut'), .75, .12), p => put($('.slice'), '--v', p));
scene(enter($('#works'), 1, -3.2), p => put($('.sun'), '--v', p));
// the working day: 10:00 to 20:00 while scrolling, the room gets dark with it
scene(track($('#feel')), p => {
put($('.dusk'), '--d', seg(p, .15, .92));
const q = Math.round(p * (LAST - FIRST) * 4) / 4; hour.textContent = `${FIRST + Math.floor(q)}:${String(q % 1 * 60).padStart(2, '0')}`;
beats.forEach((b, i) => { const at = p * 3 - i; put(b, '--t', (i ? seg(at, .02, .16) : 1) * (i < 2 ? 1 - seg(at, .86, 1) : 1)); });
});
scene(enter($('.seal'), .85, .4), p => put($('.seal'), '--k', p));
scene(enter($('#way'), .7, .1), p => put($('#way'), '--k', p));
scene(enter($('.closed'), 1, .35), p => put($('.closed'), '--v', p));
}
let busy = false, before = 0;
function glide(now) {
const k = 1 - Math.exp(-Math.min(now - before, 60) / 85); before = now; let moving = false;
const goals = scenes.map(s => s.goal());
scenes.forEach((s, i) => { const g = goals[i], n = s.at === null || Math.abs(g - s.at) < .0004 ? g : s.at + (g - s.at) * k; if (n !== s.at) { s.at = n; s.draw(n); } if (n !== g) moving = true; });
root.classList.toggle('past', scrollY > innerHeight * .19);
if (moving) requestAnimationFrame(glide); else busy = false;
}
const wake = () => { if (!busy) { busy = true; before = performance.now() - 16; requestAnimationFrame(glide); } };
const measure = () => { if (!calm) { scenes.forEach(s => s.at = null); } wake(); };
addEventListener('scroll', wake, { passive: true }); measure(); document.fonts?.ready.then(measure);
let wide = W(); addEventListener('resize', () => { if (W() !== wide || matchMedia('(hover:hover)').matches) { wide = W(); measure(); } });
let service = '';
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'], ANY = 'כל שעה';
const now = new Date(), today = now.getDay(), next = today < 4 ? today + 1 : 0;
const isToday = d => d === today && now.getHours() < LAST, thisWeek = d => today < 5 && (d > today || isToday(d));
function option(box, name, value, checked, text) {
const l = document.createElement('label'), r = document.createElement('input');
r.type = 'radio'; r.name = name; r.value = value; r.checked = checked; l.append(r, text); box.append(l); return l;
}
DAYS.forEach((d, i) => option($('.days'), 'day', i, i === next, d));
for (let m = FIRST * 60; m <= LAST * 60; m += 30) { const t = `${Math.floor(m / 60)}:${m % 60 ? '30' : '00'}`; option($('.hours'), 'hour', t, false, t); }
option($('.hours'), 'hour', ANY, true, 'כל שעה מתאימה לי').className = 'any';
function pick() {
const d = +$('[name=day]:checked').value;
$$('[name=hour]').forEach(r => { const [h, m] = r.value.split(':'); r.disabled = isToday(d) && h * 60 + +m <= now.getHours() * 60 + now.getMinutes(); if (r.disabled && r.checked) $('.any input').checked = true; });
const hour = $('[name=hour]:checked').value, any = hour === ANY, week = thisWeek(d);
const text = `היי דוד, יש לך מקום${service && ' ל' + service} ${week ? 'השבוע ביום ' + DAYS[d] : 'ביום ' + DAYS[d] + ' הקרוב'}${any ? '? כל שעה מתאימה לי.' : ` בשעה ${hour}?`}`;
const line = document.createElement('span'); line.textContent = text; $('#note').replaceChildren(line);
$('#send').href = `https://wa.me/${PHONE}?text=` + encodeURIComponent(text);
}
$('form').addEventListener('input', pick); $('form').addEventListener('submit', e => e.preventDefault()); pick();
function choose() {
const r = $('[name=what]:checked'), i = $$('[name=what]').indexOf(r);
$$('.stage img').forEach((p, n) => p.classList.toggle('on', n === i));
$('#line').textContent = r.dataset.line; $('#go').textContent = r.dataset.go; $('#go').dataset.open = r.value;
$('#price').href = `https://wa.me/${PHONE}?text=` + encodeURIComponent(`היי דוד, כמה עולה ${r.value}?`);
}
$('.pick fieldset').addEventListener('change', choose); choose();
const diary = $('#diary');
$$('[data-open]').forEach(b => b.onclick = () => { service = b.dataset.open; $('form').classList.remove('sent'); pick(); diary.showModal(); });
$('#send').addEventListener('click', () => $('form').classList.add('sent'));
$('#shut').onclick = () => diary.close();
diary.addEventListener('click', e => { if (e.target === diary) diary.close(); });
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
$('#want').onclick = () => { view.close(); service = shots[at].querySelector('.plate').textContent; $('form').classList.remove('sent'); pick(); diary.showModal(); };
view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at + 1); if (e.key === 'ArrowRight') show(at - 1); });
let from = null;
view.addEventListener('pointerdown', e => { from = e.target.matches('video') ? null : e.clientX; }); view.addEventListener('pointerup', e => { const d = e.clientX - from; if (from !== null && Math.abs(d) > 45) show(at + (d > 0 ? 1 : -1)); from = null; });
const seen = new Set(), watch = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); $('#bar').classList.toggle('on', !seen.size); }, { rootMargin: '-30px 0px -60px' });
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
