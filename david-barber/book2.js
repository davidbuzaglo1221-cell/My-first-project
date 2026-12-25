// the leather diary: service, hour, details, one last look, done. Later the same book shows, moves and cancels. $ and $$ come from app.js.
const API = 'https://david-barber.davidbarber.workers.dev', box = localStorage, diary = $('#diary'), NS = 'http://www.w3.org/2000/svg';
const ask = async (path, body) => {
  let r; try { r = await fetch(API + '/api/' + path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw Error('אין חיבור ליומן. תבדוק את האינטרנט ותנסה שוב.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(d.error ?? 'משהו השתבש. תנסה שוב.'), { status: r.status }); return d;
};
const make = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' });
const PICS = { s1: 'work-a.avif?v=3', s2: 'work-c.avif', s3: 'shears.avif', s4: 'work-b.avif', s5: 't-shears.avif', s6: 't-comb.avif' }; // until David uploads his own picture for a service
let picked = null, data, job, week = 0, day, time, hold, ends = 0, moving = null, my = null, wish = '';
const near = d => d.in === 0 ? 'היום' : d.in === 1 ? 'מחר' : 'יום ' + d.weekday + (d.in >= 7 ? ' ' + date(d.day) : ''), date = d => `${+d.slice(8, 10)}.${+d.slice(5, 7)}`;
const cash = p => p === null || p === undefined ? '' : p === 0 ? 'בלי תשלום' : `${p}\u00a0₪`;
const chosen = () => data?.services.find(s => s.id === job);
const pen = (el, text) => { if (el.textContent === text) return; const s = document.createElement('span'); s.textContent = text; el.replaceChildren(s); };
const caption = text => { $('#cap').textContent = text; };
function option(parent, name, value, text, on, off) { const l = document.createElement('label'), r = document.createElement('input'); Object.assign(r, { type: 'radio', name, value, checked: on, disabled: !!off }); l.append(r, text); parent.append(l); return l; }

// what is half written survives a refresh, on this tab only. The appointments themselves live in David's database.
const keep = () => { try { sessionStorage.draft = JSON.stringify({ open: diary.open, leaf: $('.leaf:not([hidden])').id, job, day: day?.day, time, hold, ends, name: $('#who').value, phone: $('#tel').value, msg: $('#msg').value }); } catch { /* private mode */ } };
function leaf(id) {
  const old = $('.leaf:not([hidden])'); if (old.id === id) return;
  if (diary.open && !calm) { const s = document.createElement('i'); s.className = 'sheet'; s.append(document.createElement('b')); s.onanimationend = e => e.target === s && s.remove(); $('.diary').append(s); }
  old.hidden = true; $('#' + id).hidden = false; $('form').scrollTop = 0; ($('#' + id + ' h2[tabindex]') ?? $('form')).focus({ preventScroll: true });
  const photo = $('.inside img'), src = id === 'leafMine' && my?.on ? 'david.avif' : API + '/station-eve.avif'; if (photo.getAttribute('src') !== src) photo.src = src;
  $('form').classList.toggle('sent', id === 'leafMine' && !!my?.on); keep();
}
// one press at a time, and a failure is written where the eye is
const work = async (b, err, run) => { if (b.disabled) return; b.disabled = true; err.textContent = ''; try { await run(); } catch (e) { err.textContent = e.message; } b.disabled = false; };

/* 1. the service */
function drawJobs() {
  $('#jobs').replaceChildren(...data.services.map(s => {
    const li = make('li'), b = make('button'), words = make('span'); b.type = 'button'; words.append(make('b', s.name), make('em', s.about)); const src = s.pic ? `${API}/p/${s.id}` : PICS[s.id]; if (src) b.append(Object.assign(make('img'), { src, alt: '', width: 68, height: 68 })); if (s.id === picked) b.setAttribute('aria-current', 'true');
    b.append(words, make('i', cash(s.price))); b.onclick = async () => { job = picked = s.id; b.setAttribute('aria-current', 'true'); await load(); leaf('leafWhen'); }; li.append(b); return li;
  })); $('#whatNote').textContent = 'חפיפה כלולה בכל תספורת.';
}
/* 2. the hour */
const pages = () => { const p = []; for (let i = 0; i < data.days.length; i += 5) p.push(data.days.slice(i, i + 5)); return p; };
function drawDays() {
  const p = pages(); week = Math.min(week, Math.max(p.length - 1, 0)); $('.days').replaceChildren(); (p[week] ?? []).forEach(d => { const l = option($('.days'), 'day', d.day, '', d === day); l.append(make('span', d.in === 0 ? 'היום' : d.in === 1 ? 'מחר' : d.weekday), make('small', date(d.day))); l.classList.toggle('full', !d.free.length); });
  $('#weekBack').disabled = !week; $('#more').disabled = week >= p.length - 1; if (!$('#month').hidden) drawMonth(); drawHours();
}
function drawHours() {
  if (!day) { $('.hours').replaceChildren(); pen($('#note'), 'אין כרגע ימים פתוחים.'); $('#next').hidden = true; return; }
  if (!day.free.includes(time)) time = day.free[0]; $('.hours').replaceChildren(); day.free.forEach(t => option($('.hours'), 'hour', t, t, t === time)); told();
}
function drawMonth() {
  const m = day?.day.slice(0, 7), first = new Date(m + '-01T12:00Z'), count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(), months = [...new Set(data.days.map(d => d.day.slice(0, 7)))], i = months.indexOf(m), head = make('p'), grid = make('div', '', 'grid');
  const go = (text, to) => { const b = make('button', text); b.type = 'button'; b.disabled = !months[to]; b.onclick = () => pickDay(data.days.find(d => d.day.startsWith(months[to]) && d.free.length) ?? data.days.find(d => d.day.startsWith(months[to]))); return b; };
  head.append(go('הקודם', i - 1), make('b', first.toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })), go('הבא', i + 1)); 'אבגדהוש'.split('').forEach(x => grid.append(make('i', x)));
  for (let k = 0; k < first.getUTCDay(); k++) grid.append(make('span')); for (let k = 1; k <= count; k++) { const d = data.days.find(x => x.day === `${m}-${String(k).padStart(2, '0')}`), b = make(d?.free.length ? 'button' : 'span', k); if (d?.free.length) { b.type = 'button'; b.setAttribute('aria-label', `${near(d)}, ${d.free.length} שעות פנויות`); if (d === day) b.setAttribute('aria-current', 'date'); b.onclick = () => { pickDay(d); month(false); }; } grid.append(b); }
  $('#month').replaceChildren(head, grid);
}
const month = on => { $('#month').hidden = !on; $('.hours').hidden = $('.week').hidden = on; $('#monthBtn').setAttribute('aria-expanded', on); $('#monthBtn').textContent = on ? 'חזרה לשעות' : 'לכל החודש'; if (on) drawMonth(); };
const pickDay = d => { day = d; week = Math.floor(data.days.indexOf(d) / 5); drawDays(); };
const usual = () => { const [w, t] = (box.last ?? '').split(' '); return !moving && t && day.weekday === w && time === t; };
function told() {
  const b = $('#next'); b.disabled = false; b.hidden = false;
  if (!time) { pen($('#note'), `${near(day)} מלא. להיכנס לרשימת ההמתנה?`); b.textContent = 'לרשימת ההמתנה'; b.hidden = !!moving; caption('מלא'); return; }
  pen($('#note'), moving ? `להזיז ל${near(day)}, ${time}?` : usual() ? `כמו בפעם הקודמת: ${near(day)}, ${time}.` : `${near(day)} ב-${time} פנוי.`); b.textContent = moving ? `להזיז ל-${time}` : `לשמור לי את ${time}`; caption(`${near(day)}, ${time}`);
}
async function load(want = {}) {
  try {
    data = moving ? await ask('slots', { token: moving }) : await ask('free' + (job ? '?s=' + job : '')); if (!moving) drawJobs(); job ??= data.service; if (!chosen() && !moving) job = data.service;
    $('#whenJob').textContent = moving ? 'השעה הישנה נשארת שלך עד שתבחר.' : chosen() ? [chosen().name, cash(chosen().price)].filter(Boolean).join(', ') : ''; $('#otherJob').hidden = $('#leafWhen .step').hidden = !!moving; $('#polT').textContent = data.policy;
    const [w, t] = (box.last ?? '').split(' '), same = !want.day && !day && data.days.find(d => d.weekday === w && d.free.includes(t)); if (same) time = t; if (want.hour) time = want.hour;
    day = data.days.find(d => d.day === (want.day ?? day?.day)) ?? (same || data.days.find(d => d.free.length) || data.days[0]); if (!want.quiet) week = Math.max(Math.floor(data.days.indexOf(day) / 5), 0); drawDays(); return true;
  } catch (e) { if (want.quiet) return; data = null; for (const n of ['#note', '#whatNote']) { $(n).hidden = false; pen($(n), e.message); } $('#next').textContent = 'לנסות שוב'; $('#next').disabled = $('#next').hidden = false; }
}
$('.days').onchange = e => { day = data.days.find(d => d.day === e.target.value); drawHours(); }; $('.hours').onchange = e => { time = e.target.value; told(); };
$('#weekBack').onclick = () => { week--; pickDay(pages()[week].find(d => d.free.length) ?? pages()[week][0]); }; $('#more').onclick = () => { week++; pickDay(pages()[week].find(d => d.free.length) ?? pages()[week][0]); };
$('#monthBtn').onclick = () => month($('#month').hidden); $('#otherJob').onclick = () => leaf('leafWhat');
$('#next').onclick = () => {
  if (!data) return load();
  return work($('#next'), $('#note'), async () => {
    try {
      if (moving) { const a = await ask('move', { token: moving, start: `${day.day} ${time}` }); moving = null; return mine(a); }
      if (time) { const h = await ask('hold', { start: `${day.day} ${time}`, service: job, hold }); hold = h.hold; ends = Date.now() + h.secs * 1000; tick(); }
    } catch (e) { if (e.status === 409) await load({ quiet: true }); throw e; }
    $('[data-pick]').textContent = time ? `${chosen().name}, ${near(day)} ב-${time}` : `${near(day)}, אם מתפנה מקום`; $('#extra').hidden = $('#leafWho .step').hidden = !time; $('#sure').textContent = time ? 'לסיכום' : 'תודיעו לי'; $('#who').value ||= box.name ?? ''; $('#tel').value ||= box.phone ?? ''; $('#oops').textContent = '';
    if (time && box.name && box.phone && $('#who').value === box.name) summary(); else leaf('leafWho'); // whoever has been here skips the form
  });
};
const tell = on => { $('#told').hidden = !on; $('#tell').hidden = on; }; $('#tell').onclick = () => { tell(true); $('#msg').focus(); };
/* 3 and 4. details, then one last look */
const phoneOk = v => /^(05\d{8}|\+?9725\d{8})$/.test(v.replace(/[^\d+]/g, ''));
function summary() {
  const s = chosen(), rows = [['מה', s.name], ['מתי', `${near(day)}${day.in < 7 ? ' ' + date(day.day) : ''}, ${time}`], ...(cash(s.price) ? [['מחיר', cash(s.price)]] : []), ['על שם', `${$('#who').value.trim()}, ${$('#tel').value.trim()}`], ['איפה', 'סמילנסקי 12, ראשון לציון']]; if ($('#msg').value.trim()) rows.push(['לדוד', $('#msg').value.trim()]);
  $('#sum').replaceChildren(...rows.flatMap(([k, v]) => [make('dt', k), make('dd', v)])); $('#oops3').textContent = ''; caption(`${near(day)}, ${time}`); leaf('leafSum'); tick();
}
let timer; function tick() { clearInterval(timer); const draw = () => { const left = Math.round((ends - Date.now()) / 1000); if (left > 0) $('#clock').textContent = `השעה ${time} שמורה לך עוד ${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`; else { clearInterval(timer); $('#clock').textContent = 'הזמן עבר. אם השעה עוד פנויה, היא שלך.'; } }; draw(); timer = setInterval(draw, 1000); }
$('#other').onclick = async () => { await load(); leaf('leafWhen'); }; $('#fix').onclick = () => leaf('leafWho');
$('form').addEventListener('input', () => { $('#oops').textContent = $('#oops3').textContent = ''; keep(); });
$('form').addEventListener('submit', e => {
  e.preventDefault(); const name = $('#who').value.trim(), phone = $('#tel').value.trim();
  if (!$('#leafWho').hidden) return work($('#sure'), $('#oops'), async () => {
    if (name.length < 2) { $('#who').focus(); throw Error('חסר שם.'); } if (!phoneOk(phone)) { $('#tel').focus(); throw Error('מספר הנייד לא נראה תקין. הוא צריך להתחיל ב-05.'); }
    if (time) return summary();
    await ask('wait', { day: day.day, name, phone }); Object.assign(box, { name, phone }); leaf('leafWhen'); pen($('#note'), `רשמתי אותך ל${near(day)}. מתפנה מקום? דוד יודע למי לפנות.`); $('#next').hidden = true;
  });
  if (!$('#leafSum').hidden) return work($('#yes'), $('#oops3'), async () => {
    try { const a = await ask('book', { start: `${day.day} ${time}`, service: job, name, phone, note: $('#msg').value, policy: true, promo: $('#promo').checked, hold, key: box.mykey }); Object.assign(box, { name, phone, service: job, mykey: a.key, last: `${day.weekday} ${time}` }); hold = null; clearInterval(timer); $('#msg').value = ''; tell(false); mine(a); }
    catch (x) { if (x.status === 409) load({ quiet: true }); throw x; }
  });
});
/* 5. the chair is his */
const clockNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jerusalem' }).slice(0, 16), alive = a => ['booked', 'pending', 'arrived'].includes(a.status) && a.start > clockNow();
function mine(a) {
  my = { ...a, on: alive(a) }; const on = my.on, wait = a.status === 'pending', n = Math.round((Date.parse(a.start.slice(0, 10)) - Date.parse(clockNow().slice(0, 10))) / 864e5);
  $('#mineT').textContent = !on ? a.status === 'cancelled' ? 'התור בוטל.' : 'התור הזה כבר היה.' : wait ? 'השעה שמורה לך.' : 'הכיסא שלך שמור.'; $('#mineH').textContent = a.start.slice(11); $('#mineP').textContent = `${a.service}, ${a.spoken.split(' בשעה')[0]}`; $('#mineC').textContent = `מספר הזמנה ${a.code}${cash(a.price) ? ', ' + cash(a.price) : ''}`;
  pen($('#mineN'), !on ? 'מתי שבא לך, הכיסא כאן.' : wait ? 'דוד מאשר, ואז זה סופי.' : a.auto ? 'האישור והתזכורת מגיעים לוואטסאפ.' : a.coming ? 'דוד יודע שאתה מגיע.' : 'נתראה בקרוב. עד אז, אל תיגע בשיער.'); caption(on ? n === 0 ? 'נתראה היום' : n === 1 ? 'נתראה מחר' : n === 2 ? 'נתראה בעוד יומיים' : `נתראה בעוד ${n} ימים` : 'פנוי');
  $('#oops2').textContent = ''; $('#remind').href = `${API}/c/${a.token}.ics`; $('#remind').hidden = $('.mini').hidden = !on; $('#again').hidden = on; $('#coming').hidden = !!a.coming || wait; $('#cancel').textContent = 'לבטל'; delete $('#cancel').dataset.sure; leaf('leafMine'); $('form').classList.toggle('sent', on); if (!on) my = null; seat();
}
$('#coming').onclick = () => work($('#coming'), $('#oops2'), async () => mine(await ask('coming', { token: my.token })));
$('#move').onclick = () => work($('#move'), $('#oops2'), async () => { moving = my.token; day = null; time = my.start.slice(11); if (await load()) leaf('leafWhen'); else { moving = null; throw Error('היומן לא נפתח. תנסה שוב.'); } });
$('#cancel').onclick = () => { const b = $('#cancel'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'בטוח? לבטל'; return; } work(b, $('#oops2'), async () => mine(await ask('cancel', { token: my.token }))); };
const start = async () => { moving = null; day = null; await load(); leaf('leafWhat'); }; $('#again').onclick = $('#fresh').onclick = start;
/* 6. everything of his */
const own = () => ask('me', { key: box.mykey, client: box.client });
async function past() {
  const d = await own().catch(e => ({ next: [], past: [], error: e.message })), row = (a, live) => { const li = make('li'), words = make('span'), b = make('button', live ? 'לפתוח' : 'שוב'); b.type = 'button'; b.setAttribute('aria-label', `${live ? 'לפתוח את' : 'לקבוע שוב'} ${a.service}`); words.append(make('b', a.service), make('em', `${a.spoken}${{ cancelled: ', בוטל', noshow: ', לא הגעת', pending: ', מחכה לאישור' }[a.status] ?? ''}`)); li.append(words, b); b.onclick = live ? () => mine(a) : async () => { moving = null; day = null; job = a.service_id; await load(); leaf('leafWhen'); }; return li; };
  $('#mineList').replaceChildren(...d.next.map(a => row(a, true)), ...d.past.map(a => row(a)));
  pen($('#cardN'), d.error ?? (d.card ? d.card.full ? `הכרטיסייה מלאה: ${d.card.gift}.` : `${d.card.n} מתוך ${d.card.of}. בסוף: ${d.card.gift}.` : !d.next.length && !d.past.length ? 'מהטלפון הזה עוד לא קבעת. קבעת ממקום אחר? תכתוב לדוד והוא ישלח לך קישור לתורים שלך.' : '')); $('#cardN').hidden = !$('#cardN').textContent; $('#fresh').hidden = !!d.next.length; caption(''); leaf('leafPast');
}
$$('[data-mine]').forEach(b => b.onclick = () => work(b, $('#oops2'), past));

async function openDiary(service, want) {
  moving = null; wish = service || ''; if (!diary.open) diary.showModal(); keep();
  if (!want) { const d = box.mykey || box.client ? await own().catch(() => null) : null; if (d?.name) { box.name ??= d.name; box.phone ??= d.phone; } if (d?.next.length) return mine(d.next[0]); }
  job = want?.service ?? job; if (!await load(want)) return; const s = data.services.find(x => x.name === wish) ?? data.services.find(x => x.id === (want?.service ?? box.service));
  if (s && s.id !== job) { job = s.id; await load(want); } picked = s?.id ?? null; pen($('#helloN'), time ? `${near(day)} ב-${time} פנוי.` : ''); leaf(s ? 'leafWhen' : 'leafHello'); // whoever has been here goes straight to the hours
}
$$('[data-privacy]').forEach(a => a.href = API + '/privacy');
$('#shut').onclick = () => diary.close(); diary.addEventListener('click', e => { if (e.target === diary) diary.close(); });
diary.addEventListener('close', () => { keep(); if (hold) { ask('drop', { hold }).catch(() => {}); hold = null; } if (!$('#leafMine').hidden || !$('#leafPast').hidden) leaf('leafHello'); });
$('#hello').onclick = () => { if (data) { drawJobs(); leaf('leafWhat'); } else work($('#hello'), $('#helloN'), async () => { if (!await load()) throw Error('אין חיבור ליומן. תבדוק את האינטרנט ותנסה שוב.'); leaf('leafWhat'); }); };
// while he is choosing, hours that others take disappear in front of him
setInterval(() => { if (!document.hidden && diary.open && !$('#leafWhen').hidden && data && !$('#next').disabled && !$('#next').hidden) load({ quiet: true }); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && diary.open && !$('#leafWhen').hidden && data) load({ quiet: true }); });

// the page says the prices that are in the diary now. Without the diary it keeps its own words
function prices(list) {
  const known = list.filter(s => s.price); if (known.length) Object.assign($('#ask details p'), { textContent: [...known.map(s => `${s.name}, ${cash(s.price)}`), 'חפיפה כלולה בכל תספורת.'].join('\n') }).style.whiteSpace = 'pre-line';
  const set = $('.pick fieldset'), row = s => $$('[name=what]').find(r => r.value === s.name); if (!known.length) return;
  known.forEach((s, i) => {
    if (!row(s)) { // a service the page does not name yet gets its own line and picture, in the diary's order
      const l = option(set, 'what', s.name, s.name), at = $$('[name=what]').indexOf(i ? row(known[i - 1]) : null); Object.assign(l.firstChild.dataset, { line: s.about, go: 'לקבוע תור' }); $$('.pick label')[at]?.after(l);
      $$('.stage img')[at]?.after(Object.assign(make('img'), { src: 'shears.avif', alt: '' }));
    }
    const l = row(s).parentElement; (l.querySelector('small') ?? l.appendChild(make('small'))).textContent = cash(s.price);
  });
  $('#price').style.display = 'none'; if (!$('.wash')) set.after(make('p', 'חפיפה כלולה בכל תספורת.', 'wash'));
}
// three nearest days that have room, and in each an early, a middle and a late hour. One tap opens the diary on that hour
function hours(f) {
  const open = f.days.filter(d => d.free.length).slice(0, 3), list = $('#soon ul'); $('#soon').hidden = !open.length;
  list.replaceChildren(...open.map(d => { const li = make('li'), n = d.free.length, times = [...new Set([d.free[0], d.free[n >> 1], d.free[n - 1]])]; li.append(make('b', near(d))); times.forEach(t => { const b = make('button', t); b.type = 'button'; b.setAttribute('aria-label', `${near(d)} בשעה ${t}, לפתוח ביומן`); b.onclick = () => openDiary('', { day: d.day, hour: t }); li.append(b); }); return li; }));
}
// the opening of the page: the next free hour, or the appointment this phone already has
async function seat() {
  const d = box.mykey || box.client ? await own().catch(() => null) : null, a = d?.next[0];
  if (a) { $('#seatH').textContent = a.start.slice(11); $('#seatD').textContent = 'התור שלך'; $('#seatB').textContent = `יום ${a.weekday} ${date(a.start)}`; delete $('.seat').dataset.want; return; }
  const last = d?.past[0]?.service_id ?? box.service, f = await ask('free' + (last ? '?s=' + last : '')).catch(() => null), n = f?.days.find(x => x.free.length); if (f) { prices(f.services); hours(f); } if (!n) return;
  $('#seatH').textContent = n.free[0]; $('#seatD').textContent = 'פנוי ' + near(n).replace(/^יום/, 'ביום'); $('#seatB').textContent = 'לקבוע את התור'; $('.seat').dataset.want = JSON.stringify({ day: n.day, hour: n.free[0], ...(last && { service: f.service }) });
}
$('.seat').onclick = () => { const w = $('.seat').dataset.want; openDiary('', w && JSON.parse(w)); };
(async () => {
  const h = new URLSearchParams(location.hash.slice(1)); if (h.get('m')) box.client = h.get('m');
  if (h.get('m') || h.get('d')) { history.replaceState(null, '', location.pathname); seat(); return openDiary('', h.get('d') && { day: h.get('d'), hour: h.get('h') }); }
  seat(); let d; try { d = JSON.parse(sessionStorage.draft); } catch { return; }
  $('#who').value = d.name ?? ''; $('#tel').value = d.phone ?? ''; $('#msg').value = d.msg ?? ''; if (d.msg) tell(true);
  if (d.open && ['leafWhen', 'leafWho', 'leafSum'].includes(d.leaf) && d.day) { job = d.job; diary.showModal(); hold = d.hold; ends = d.ends; const held = ends > Date.now(); await load({ day: d.day, hour: d.time }); if (held && day?.day === d.day) { time = d.time; $('[data-pick]').textContent = `${chosen().name}, ${near(day)} ב-${time}`; if (d.leaf === 'leafSum') summary(); else leaf(d.leaf); } else leaf('leafWhen'); }
})();
