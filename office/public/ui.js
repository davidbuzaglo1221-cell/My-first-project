const $ = id => document.getElementById(id), pad = n => String(n).padStart(2, '0');
export const ROLE = { lead: 'ראש צוות', developer: 'מפתח', tester: 'בודק', guest: 'אורח' }, FEM = { developer: 'מפתחת', tester: 'בודקת', guest: 'אורחת' };
export const roleName = p => p.role === 'lead' ? (p.gender === 'f' ? 'ראשת צוות' : 'ראש צוות') : p.gender === 'f' ? FEM[p.role] : ROLE[p.role];
export const clock = ms => { const s = Math.max(0, ms / 1000 | 0), h = s / 3600 | 0; return (h ? h + ':' + pad(s / 60 % 60 | 0) : (s / 60 | 0)) + ':' + pad(s % 60); };
const span = ms => { const m = Math.round(ms / 60000), h = m / 60 | 0; return m < 1 ? 'פחות מדקה' : (h ? (h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h.toLocaleString('he') + ' שעות') + (m % 60 ? ' ו־' + m % 60 + ' דק׳' : '') : m === 1 ? 'דקה' : m + ' דקות'); };
const ago = t => { if (!t) return 'אין עדיין'; const m = (Date.now() - t) / 60000; return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${(m | 0) === 1 ? 'דקה' : (m | 0) + ' דק׳'}` : new Date(t).toDateString() === new Date().toDateString() ? 'היום ב־' + time(t) : new Date(t).toLocaleDateString('he', { day: 'numeric', month: 'numeric' }) + ' ב־' + time(t); };
const time = t => new Date(t).toLocaleTimeString('he', { hour: '2-digit', minute: '2-digit' }), big = n => n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' מיליון' : n >= 1e4 ? Math.round(n / 1e3) + ' אלף' : n.toLocaleString('he');
const f = (p, m, w) => p.gender === 'f' ? w : m;
export const status = p => p.state === 'waiting' ? f(p, 'מחכה', 'מחכה') + ' לתשובה שלך' : p.state === 'working' ? p.activity ?? f(p, 'עובד', 'עובדת') : f(p, 'פנוי', 'פנויה');
// Everything that comes from the logs goes in as text, never as markup.
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export class Panel {
  constructor({ onRoom, onPerson, onAll }) {
    Object.assign(this, { onRoom, onPerson, rows: new Map() });
    $('all').onclick = onAll; $('toggle').onclick = () => this.open(!document.body.classList.contains('show-menu'));
    $('closeMenu').onclick = () => this.open(false); $('closeCard').onclick = () => this.card(null);
  }
  open(yes) { document.body.classList.toggle('show-menu', yes); $('toggle').setAttribute('aria-expanded', yes); }
  render(data) {
    this.data = data; const all = data.rooms.flatMap(r => r.people), n = all.filter(p => p.state === 'working').length, wait = data.rooms.filter(r => r.people.some(p => p.state === 'waiting'));
    $('active').textContent = n === 0 ? 'אף אחד לא עובד עכשיו' : n === 1 ? 'אחד עובד עכשיו' : `${n} עובדים עכשיו`; $('toggleText').textContent = wait.length ? 'מחכים לך' : n ? `${n} עובדים` : 'הצוות'; $('toggle').classList.toggle('red', !!wait.length);
    const lim = $('limits'); lim.replaceChildren(); lim.hidden = !data.limits;
    for (const [k, t] of [['fiveHour', 'חמש שעות'], ['week', 'שבוע']]) { const w = data.limits?.[k]; if (!w) continue; const pct = Math.round(w.used), row = el('div', 'limit' + (pct >= 85 ? ' hot' : '')), bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.min(100, pct) + '%'; bar.append(fill); row.append(el('b', '', t), el('span', 'num', pct + '%'), bar, el('small', '', 'מתחדש ' + (new Date(w.resetsAt).toDateString() === new Date().toDateString() ? 'ב־' : new Date(w.resetsAt).toLocaleDateString('he', { weekday: 'long' }) + ' ב־') + time(w.resetsAt))); lim.append(row); }
    const box = $('alerts'); box.replaceChildren(...wait.map(r => { const p = r.people.find(x => x.state === 'waiting'), b = el('button', 'alert'); b.append(el('b', '', `${r.name}: ${p.name} ${f(p, 'מחכה', 'מחכה')} לך`), el('span', '', p.question ?? '')); b.onclick = () => this.onPerson(p.id); return b; }));
    const list = $('teams'), focus = document.activeElement?.dataset?.id; this.rows.clear();
    list.replaceChildren(...data.rooms.map(r => {
      const s = el('section'), h = el('button', 'room', r.name); h.style.setProperty('--c', r.color); h.dataset.id = r.id; h.onclick = () => this.onRoom(r.id); s.append(h);
      for (const p of r.people) { if (p.role === 'guest' && p.state === 'idle') continue; const b = el('button', 'person'); b.dataset.id = p.id; b.dataset.state = p.state; const t = el('span', 'st'), c = el('span', 'num'); b.append(el('b', '', p.name), el('span', 'ro', roleName(p)), t, c); t.textContent = status(p); b.onclick = () => this.onPerson(p.id); this.rows.set(p.id, [p, c]); s.append(b); }
      return s;
    }));
    if (focus) list.querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); this.select(this.current); this.tick(); if (this.cardId) this.fill();
  }
  select(id) { this.current = id; for (const b of $('teams').querySelectorAll('button')) b.classList.toggle('on', b.dataset.id === id); }
  tick() { for (const [p, c] of this.rows.values()) c.textContent = p.state === 'working' && p.since ? clock(Date.now() - p.since) : ''; const c = $('cardClock'); if (c && this.now?.since) c.textContent = clock(Date.now() - this.now.since); }
  card(id) { this.cardId = id; document.body.classList.toggle('show-card', !!id); $('card').inert = !id; if (id) { this.fill(); $('cardBody').scrollTop = 0; } }
  fill() {
    const room = this.data.rooms.find(r => r.people.some(p => p.id === this.cardId)), p = room.people.find(x => x.id === this.cardId), t = p.tokens, total = t.input + t.output + t.cacheWrite + t.cacheRead, out = [];
    this.now = p.state === 'working' ? p : null; $('card').style.setProperty('--c', room.color); $('cardName').textContent = p.name; $('cardRole').textContent = `${roleName(p)} · ${room.name}`;
    const now = el('div', 'now'); now.dataset.state = p.state; const line = el('div', 'line'); line.append(el('b', '', status(p))); if (this.now) { const c = el('span', 'num'); c.id = 'cardClock'; line.append(c); } now.append(line);
    const what = p.state === 'waiting' ? p.question : p.state === 'working' ? p.title : null; if (what) now.append(el('p', '', what)); if (p.state === 'waiting') now.append(el('small', '', 'התשובה ניתנת בשיחה עצמה')); if (p.running > 1) now.append(el('small', '', `${p.running} שיחות פעילות במקביל`)); out.push(now);
    const dl = el('dl'); for (const [k, v, s] of [['זמן עבודה מצטבר', p.workMs ? span(p.workMs) : 'אין עדיין'], ['טוקנים', total ? big(total) : 'אין עדיין', total ? `נכתבו ${big(t.output)}, השאר קריאה` : ''], ['פעילות אחרונה', p.state === 'working' ? 'עכשיו' : ago(p.lastAt)]]) { const d = el('dd', '', v); if (s) d.append(el('small', '', s)); dl.append(el('dt', '', k), d); } out.push(dl);
    out.push(el('h3', '', 'משימות אחרונות')); if (p.tasks.length) { const ul = el('ul', 'tasks'); for (const x of p.tasks) { const li = el('li'); li.append(el('span', '', x.title), el('small', '', ago(x.at))); ul.append(li); } out.push(ul); } else out.push(el('p', 'none', 'עוד אין משימות. הן יופיעו כאן אחרי העבודה הראשונה.'));
    out.push(el('h3', '', 'סקילים')); if (p.skills.length) { const ul = el('ul', 'skills'); for (const x of p.skills) ul.append(el('li', '', x)); out.push(ul); } else out.push(el('p', 'none', 'עוד לא נעשה שימוש בסקיל.'));
    out.push(el('h3', '', 'הגדרת התפקיד'), el('p', '', this.data.roles[p.role])); $('cardBody').replaceChildren(...out);
  }
}
