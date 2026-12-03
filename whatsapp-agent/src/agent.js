// David's WhatsApp reply agent — the conversation brain.
// Pure logic: takes one incoming message, returns the messages to send.
// No network here, so the same code runs on the server, in tests and in the test page.
//
// Rules agreed with David (03.12.2026):
// - answers questions alone (prices, hours, services, location);
// - collects a booking request and sends it to David; the client gets a
//   confirmation ONLY after David taps "אשר";
// - anything it doesn't understand goes to David; it never invents answers.
// Voice: short, certain, calm. No exclamation marks, no emojis.

export const LIMITS = { buttons: 3, buttonTitle: 20, rows: 10, rowTitle: 24, rowDesc: 72, listButton: 20 };

const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export function emptyStore() {
  return { clients: {}, requests: {}, seq: 0 };
}

// ---------- time (always in the business time zone) ----------

function localParts(date, timeZone) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { day: `${p.year}-${p.month}-${p.day}`, weekday: wd, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

function addDays(dayKey, n) {
  const d = new Date(`${dayKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekdayOf(dayKey) {
  return new Date(`${dayKey}T12:00:00Z`).getUTCDay();
}

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function dayLabel(dayKey, todayKey) {
  if (dayKey === todayKey) return 'היום';
  if (dayKey === addDays(todayKey, 1)) return 'מחר';
  const [, m, d] = dayKey.split('-').map(Number);
  return `יום ${WEEKDAYS[weekdayOf(dayKey)]} ${d}.${m}`;
}

// ---------- text understanding (Hebrew, no AI needed) ----------

export function normalize(text) {
  return String(text || '')
    .replace(/[֑-ׇ]/g, '') // niqqud
    .replace(/[?!.,״"׳'()\-–—:;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const INTENTS = [
  ['cancel', /(לבטל|ביטול|מבטל|לא אגיע|לא אוכל להגיע)/],
  ['human', /(דוד|בן אדם|נציג|לדבר איתך|לדבר עם)/],
  ['book', /(תור|לקבוע|להזמין|פנוי|יש מקום|מתי אפשר|אפשר לבוא|להגיע)/],
  ['prices', /(מחיר|כמה עולה|כמה זה|עלות|מחירון|כמה לוקח|₪|שקל)/],
  ['hours', /(שעות|פתוח|סגור|עד מתי|מאיזה שעה|ימים|שבת|שישי)/],
  ['location', /(איפה|כתובת|מיקום|מגיעים|חניה|וויז|waze)/],
  ['services', /(שירותים|מה אתה עושה|מה יש|זקן|ילד|פייד|fade)/],
  ['thanks', /^(תודה|תודה רבה|סבבה|מעולה|אחלה|אוקיי|אוקי|ok|👍)$/],
  ['greeting', /^(היי|הי|שלום|אהלן|הלו|בוקר טוב|ערב טוב|מה קורה|מה נשמע|יו)( .*)?$/],
];

export function detectIntent(text) {
  const t = normalize(text);
  if (!t) return 'empty';
  for (const [name, re] of INTENTS) if (re.test(t)) return name;
  return 'unknown';
}

// ---------- the agent ----------

export function createAgent(config, store = emptyStore(), opts = {}) {
  const now = opts.now || (() => new Date());
  const ownerPhone = String(config.ownerPhone || opts.ownerPhone || 'owner');
  const tz = config.timezone || 'Asia/Jerusalem';
  const services = config.services;
  const svc = (id) => services.find((s) => s.id === id);

  // ----- messages -----
  const text = (to, body) => ({ to, type: 'text', body });
  const buttons = (to, body, btns) => ({ to, type: 'buttons', body, buttons: btns });
  const list = (to, body, button, rows) => ({ to, type: 'list', body, button, rows });

  const menuButtons = [
    { id: 'menu:book', title: 'לקבוע תור' },
    { id: 'menu:prices', title: 'מחירים' },
    { id: 'menu:hours', title: 'שעות ומיקום' },
  ];

  function client(phone, profileName) {
    const c = store.clients[phone] || (store.clients[phone] = { step: 'idle', name: null, profileName: null });
    if (profileName && !c.profileName) c.profileName = profileName;
    return c;
  }

  const firstName = (c) => (c.name || c.profileName || '').split(' ')[0];

  function pricesText() {
    const lines = services.map((s) => `${s.title} · ${s.price} ₪`);
    return lines.join('\n');
  }

  function hoursText() {
    const h = config.hours;
    const fmt = (d) => (h[d] ? `${h[d][1]}–${h[d][0]}` : 'סגור');
    const weekdaysSame = [0, 1, 2, 3].every((d) => fmt(d) === fmt(0));
    const lines = [];
    if (weekdaysSame) lines.push(`ראשון עד רביעי · ${fmt(0)}`);
    else [0, 1, 2, 3].forEach((d) => lines.push(`${WEEKDAYS[d]} · ${fmt(d)}`));
    lines.push(`חמישי · ${fmt(4)}`, `שישי · ${fmt(5)}`, `שבת · ${fmt(6)}`);
    return lines.join('\n');
  }

  // ----- availability -----
  function busy(dayKey) {
    return Object.values(store.requests)
      .filter((r) => r.day === dayKey && (r.status === 'approved' || r.status === 'pending'))
      .map((r) => [toMin(r.time), toMin(r.time) + svc(r.serviceId).minutes]);
  }

  function freeSlots(dayKey, serviceId) {
    const hours = config.hours[String(weekdayOf(dayKey))];
    if (!hours) return [];
    const [open, close] = hours.map(toMin);
    const len = svc(serviceId).minutes;
    const step = config.slotStepMinutes || 30;
    const nowP = localParts(now(), tz);
    const earliest = dayKey === nowP.day ? nowP.minutes + 60 : -1;
    const taken = busy(dayKey);
    const out = [];
    for (let t = open; t + len <= close; t += step) {
      if (t < earliest) continue;
      if (taken.some(([a, b]) => t < b && t + len > a)) continue;
      out.push(toHHMM(t));
    }
    return out;
  }

  function openDays(serviceId) {
    const today = localParts(now(), tz).day;
    const days = [];
    for (let i = 0; i < (config.daysAhead || 7) + 1 && days.length < LIMITS.rows; i++) {
      const d = addDays(today, i);
      if (freeSlots(d, serviceId).length) days.push(d);
    }
    return days;
  }

  // ----- booking steps -----
  function askService(phone, c) {
    c.step = 'pick_service';
    return [list(phone, 'מה עושים?', 'לבחירה', services.map((s) => ({
      id: `svc:${s.id}`, title: s.title, description: `${s.minutes} דקות · ${s.price} ₪`,
    })))];
  }

  function askDay(phone, c, lead = 'איזה יום נוח לך?') {
    const today = localParts(now(), tz).day;
    const days = openDays(c.serviceId);
    if (!days.length) {
      c.step = 'idle';
      return [text(phone, 'השבוע מלא. העברתי לדוד, הוא יחזור אליך עם מקום.'), ...notifyOwner(phone, c, 'מבקש תור והשבוע מלא')];
    }
    c.step = 'pick_day';
    return [list(phone, lead, 'ימים פנויים', days.map((d) => ({
      id: `day:${d}`, title: dayLabel(d, today), description: `${freeSlots(d, c.serviceId).length} שעות פנויות`,
    })))];
  }

  function askTime(phone, c, offset = 0) {
    const slots = freeSlots(c.day, c.serviceId);
    if (!slots.length) return askDay(phone, c, 'היום הזה כבר התמלא. יום אחר?');
    c.step = 'pick_time';
    const today = localParts(now(), tz).day;
    const page = slots.slice(offset);
    const more = page.length > LIMITS.rows;
    const shown = more ? page.slice(0, LIMITS.rows - 1) : page;
    const rows = shown.map((t) => ({ id: `time:${t}`, title: t }));
    if (more) rows.push({ id: `more:${offset + shown.length}`, title: 'שעות מאוחרות יותר' });
    return [list(phone, `${dayLabel(c.day, today)}. באיזו שעה?`, 'שעות פנויות', rows)];
  }

  function askNameOrSubmit(phone, c) {
    if (c.name) return submitRequest(phone, c);
    c.step = 'ask_name';
    const guess = c.profileName ? c.profileName.split(' ')[0] : null;
    if (guess) {
      return [buttons(phone, `על איזה שם לרשום?`, [
        { id: `name:${guess}`.slice(0, 200), title: guess.slice(0, LIMITS.buttonTitle) },
        { id: 'name:other', title: 'שם אחר' },
      ])];
    }
    return [text(phone, 'על איזה שם לרשום?')];
  }

  function submitRequest(phone, c) {
    const id = `r${++store.seq}`;
    const s = svc(c.serviceId);
    const today = localParts(now(), tz).day;
    store.requests[id] = {
      id, phone, name: c.name, serviceId: c.serviceId, day: c.day, time: c.time,
      status: 'pending', createdAt: now().toISOString(),
    };
    c.step = 'waiting_owner';
    c.pending = id;
    const when = `${dayLabel(c.day, today)} ב-${c.time}`;
    return [
      text(phone, `רשמתי. ${s.title}, ${when}.\nדוד מאשר ואני חוזר אליך עם אישור סופי.`),
      buttons(ownerPhone, `בקשת תור חדשה\n${c.name} · ${s.title}\n${when}\n${pretty(phone)}`, [
        { id: `approve:${id}`, title: 'אשר' },
        { id: `decline:${id}`, title: 'לא מתאים' },
      ]),
    ];
  }

  function notifyOwner(phone, c, what, quote) {
    const who = c.name || c.profileName || 'לקוח';
    const body = quote ? `${who} (${pretty(phone)}) ${what}:\n"${quote}"` : `${who} (${pretty(phone)}) ${what}`;
    return [text(ownerPhone, body)];
  }

  // ----- parsing free text inside the booking flow -----
  function matchService(t) {
    const n = normalize(t);
    const sorted = [...services].sort((a, b) => b.title.length - a.title.length);
    return sorted.find((s) => n.includes(normalize(s.title)))?.id
      || (/(זקן)/.test(n) && /(תספורת|ו)/.test(n) ? 'cut_beard' : null)
      || (/זקן/.test(n) ? 'beard' : null)
      || (/ילד/.test(n) ? 'kid' : null)
      || (/תספורת/.test(n) ? 'cut' : null);
  }

  function matchDay(t, serviceId) {
    const n = normalize(t);
    const today = localParts(now(), tz).day;
    const days = openDays(serviceId);
    if (/היום/.test(n)) return days.includes(today) ? today : null;
    if (/מחר/.test(n)) { const d = addDays(today, 1); return days.includes(d) ? d : null; }
    const wd = WEEKDAYS.findIndex((w) => n.includes(w));
    if (wd >= 0) return days.find((d) => weekdayOf(d) === wd) || null;
    return null;
  }

  function matchTime(t) {
    const m = normalize(t).match(/\b([01]?\d|2[0-3])(?: ?(?:[: .]) ?([0-5]\d))?\b/);
    if (!m) return null;
    let h = Number(m[1]);
    if (h >= 1 && h <= 7) h += 12; // "ב-5" in Hebrew means five in the afternoon
    return `${String(h).padStart(2, '0')}:${m[2] || '00'}`;
  }

  // ----- client entry point -----
  function onClient(phone, msg) {
    const c = client(phone, msg.profileName);
    const reply = msg.type === 'reply' ? msg.id : null;
    const raw = msg.type === 'text' ? msg.text : (msg.title || '');

    // voice notes, photos, stickers: the agent can't read them, so David gets them
    if (msg.media) {
      const kinds = { audio: 'הקלטה', image: 'תמונה', video: 'סרטון', sticker: 'מדבקה', document: 'קובץ' };
      const k = kinds[msg.media] || 'הודעה';
      return [text(phone, 'קיבלתי. העברתי לדוד, הוא יחזור אליך.'), ...notifyOwner(phone, c, `שלח ${k} (פתח את השיחה איתו)`)];
    }

    // global exits
    if (!reply && /^(ביטול|עזוב|לא משנה|תפריט)$/.test(normalize(raw)) && c.step !== 'idle' && c.step !== 'waiting_owner') {
      c.step = 'idle';
      return [buttons(phone, 'בסדר. במה עוד אפשר לעזור?', menuButtons)];
    }

    if (reply) {
      const [kind, value] = [reply.split(':')[0], reply.slice(reply.indexOf(':') + 1)];
      if (kind === 'menu') return onIntent(phone, c, value, raw);
      if (kind === 'svc' && svc(value)) { c.serviceId = value; return askDay(phone, c); }
      if (kind === 'day' && c.serviceId) { c.day = value; return askTime(phone, c); }
      if (kind === 'more' && c.day) return askTime(phone, c, Number(value));
      if (kind === 'time' && c.day) {
        if (!freeSlots(c.day, c.serviceId).includes(value)) return askTime(phone, c);
        c.time = value;
        return askNameOrSubmit(phone, c);
      }
      if (kind === 'name') {
        if (value === 'other') return [text(phone, 'על איזה שם לרשום?')];
        c.name = value;
        return submitRequest(phone, c);
      }
    }

    switch (c.step) {
      case 'pick_service': {
        const id = matchService(raw);
        if (id) { c.serviceId = id; return askDay(phone, c); }
        break;
      }
      case 'pick_day': {
        const d = matchDay(raw, c.serviceId);
        if (d) { c.day = d; const t = matchTime(raw); if (t && freeSlots(d, c.serviceId).includes(t)) { c.time = t; return askNameOrSubmit(phone, c); } return askTime(phone, c); }
        break;
      }
      case 'pick_time': {
        const t = matchTime(raw);
        if (t && freeSlots(c.day, c.serviceId).includes(t)) { c.time = t; return askNameOrSubmit(phone, c); }
        if (t) return [text(phone, `${t} לא פנויה.`), ...askTime(phone, c)];
        break;
      }
      case 'ask_name': {
        const name = String(raw).trim().replace(/\s+/g, ' ');
        if (name && name.length <= 40 && detectIntent(name) === 'unknown') { c.name = name; return submitRequest(phone, c); }
        break;
      }
      default:
        break;
    }

    const intent = detectIntent(raw);
    // inside a step, an unrelated question is answered, then the step is repeated
    if (['pick_service', 'pick_day', 'pick_time', 'ask_name'].includes(c.step)) {
      if (['prices', 'hours', 'location', 'services'].includes(intent)) {
        return [...answer(phone, intent), ...repeatStep(phone, c)];
      }
      if (intent === 'human') { c.step = 'idle'; return onIntent(phone, c, 'human', raw); }
      return [text(phone, 'אפשר לבחור מהרשימה, או לכתוב "ביטול".'), ...repeatStep(phone, c)];
    }
    return onIntent(phone, c, intent, raw);
  }

  function repeatStep(phone, c) {
    if (c.step === 'pick_service') return askService(phone, c);
    if (c.step === 'pick_day') return askDay(phone, c);
    if (c.step === 'pick_time') return askTime(phone, c);
    if (c.step === 'ask_name') return [text(phone, 'על איזה שם לרשום?')];
    return [];
  }

  function answer(phone, intent) {
    if (intent === 'prices') return [text(phone, pricesText())];
    if (intent === 'services') return [text(phone, `${pricesText()}\n\nאפשר לקבוע ישר מכאן.`)];
    if (intent === 'hours') return [text(phone, hoursText())];
    if (intent === 'location') return [text(phone, config.location)];
    return [];
  }

  function onIntent(phone, c, intent, raw) {
    const name = firstName(c);
    switch (intent) {
      case 'book':
        if (c.step === 'waiting_owner') return [text(phone, 'הבקשה הקודמת שלך אצל דוד. ברגע שהוא מאשר, אני חוזר אליך.')];
        return askService(phone, c);
      case 'prices':
      case 'services':
        return [buttons(phone, answer(phone, intent)[0].body, [{ id: 'menu:book', title: 'לקבוע תור' }])];
      case 'hours':
        return [buttons(phone, `${hoursText()}\n\n${config.location}`, [{ id: 'menu:book', title: 'לקבוע תור' }])];
      case 'location':
        return answer(phone, 'location');
      case 'cancel': {
        const mine = Object.values(store.requests).filter((r) => r.phone === phone && ['approved', 'pending'].includes(r.status));
        if (!mine.length) return [text(phone, 'לא מצאתי תור פעיל על המספר הזה.')];
        const r = mine[mine.length - 1];
        r.status = 'cancelled';
        c.step = 'idle';
        const today = localParts(now(), tz).day;
        return [
          text(phone, 'ביטלתי. תודה שעדכנת.'),
          text(ownerPhone, `ביטול: ${r.name} · ${svc(r.serviceId).title} · ${dayLabel(r.day, today)} ב-${r.time}`),
        ];
      }
      case 'human':
        return [text(phone, 'העברתי לדוד. הוא יחזור אליך בהקדם.'), ...notifyOwner(phone, c, 'מבקש לדבר איתך', raw)];
      case 'thanks':
        return [text(phone, 'בכיף.')];
      case 'greeting':
      case 'empty':
        return [buttons(phone, `${name ? `היי ${name}` : 'היי'}, כאן העוזר של דוד. במה אפשר לעזור?`, menuButtons)];
      default:
        return [
          buttons(phone, 'העברתי את זה לדוד, הוא יחזור אליך. בינתיים, אפשר גם מכאן:', menuButtons),
          ...notifyOwner(phone, c, 'כתב', raw),
        ];
    }
  }

  // ----- owner (David) entry point -----
  function onOwner(msg) {
    const reply = msg.type === 'reply' ? msg.id : null;
    const today = localParts(now(), tz).day;
    if (reply && /^(approve|decline):/.test(reply)) {
      const [kind, id] = reply.split(':');
      const r = store.requests[id];
      if (!r) return [text(ownerPhone, 'לא מצאתי את הבקשה הזו.')];
      if (r.status !== 'pending') return [text(ownerPhone, `הבקשה של ${r.name} כבר טופלה.`)];
      const c = client(r.phone);
      const s = svc(r.serviceId);
      const when = `${dayLabel(r.day, today)} ב-${r.time}`;
      if (kind === 'approve') {
        r.status = 'approved';
        c.step = 'idle';
        c.pending = null;
        return [
          text(r.phone, `התור אושר.\n${s.title} · ${when}\n${config.location}\n\nאם משהו משתנה, פשוט לכתוב "לבטל".`),
          text(ownerPhone, `אושר. ${r.name} קיבל הודעה.`),
        ];
      }
      r.status = 'declined';
      c.pending = null;
      c.serviceId = r.serviceId;
      return [
        ...askDay(r.phone, c, 'השעה הזו כבר לא מתאימה לדוד. נבחר זמן אחר?'),
        text(ownerPhone, `עדכנתי את ${r.name} שיבחר זמן אחר.`),
      ];
    }
    const pending = Object.values(store.requests).filter((r) => r.status === 'pending');
    if (!pending.length) return [text(ownerPhone, 'אין בקשות שמחכות לך.')];
    return pending.map((r) => buttons(ownerPhone,
      `מחכה לאישור\n${r.name} · ${svc(r.serviceId).title}\n${dayLabel(r.day, today)} ב-${r.time}\n${pretty(r.phone)}`,
      [{ id: `approve:${r.id}`, title: 'אשר' }, { id: `decline:${r.id}`, title: 'לא מתאים' }]));
  }

  function handle(from, msg) {
    return String(from) === ownerPhone ? onOwner(msg) : onClient(String(from), msg);
  }

  return { handle, onClient, onOwner, freeSlots, openDays, store };
}

export function pretty(phone) {
  const p = String(phone);
  if (/^9725\d{8}$/.test(p)) return `0${p.slice(3, 5)}-${p.slice(5)}`;
  return p;
}
