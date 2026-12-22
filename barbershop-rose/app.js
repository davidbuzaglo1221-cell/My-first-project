(() => {
  const S = window.SHOP, $ = s => document.querySelector(s), reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  document.querySelectorAll('[data-name]').forEach(e => e.textContent = S.name);
  const price = s => s.price == null ? S.noPrice : `${s.price} ₪`, ANG = [60, 30, -30, -60].map(d => d * Math.PI / 180); // מימין לשמאל, כמו הקריאה
  let pick = -1;
  S.services.forEach((s, i) => {
    const l = document.createElement('label'); l.className = 'row'; l.innerHTML = '<input type="radio" name="service"><b></b><bdi dir="rtl"></bdi><small></small>';
    const [a, b, p, n] = l.children; a.value = i; b.textContent = s.name; p.textContent = price(s); p.classList.toggle('none', s.price == null); n.textContent = s.note; $('#rows').append(l);
  });
  const win = $('.window'), inputs = [...document.querySelectorAll('.row input')];
  function set(i, first) {
    if (i === pick) return; const dir = i > pick ? 1 : -1; pick = i; const s = S.services[i]; inputs[i].checked = true; Metal.hand(ANG[i]); $('#end').textContent = '';
    if (!first) $('#sum').textContent = `${s.name}, ${price(s)}`;
    const old = win.querySelector('b:last-child'), b = document.createElement('b'); b.innerHTML = '<i></i><u></u>'; b.children[0].textContent = s.name; b.children[1].textContent = price(s); b.dir = 'rtl'; win.classList.toggle('none', s.price == null); b.style.gridArea = old.style.gridArea = '1/1'; win.append(b);
    // חלון התאריך מתגלגל
    if (first || reduce) { win.replaceChildren(b); return; }
    const o = { duration: 420, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'both' }; b.animate([{ transform: `translateY(${dir * 160}%)` }, { transform: 'none' }], o);
    old.animate([{ transform: 'none' }, { transform: `translateY(${-dir * 160}%)` }], o).finished.then(() => old.remove()); navigator.vibrate?.(8);
  }
  $('#rows').addEventListener('change', e => set(+e.target.value));
  set(0, true);
  // סיבוב המחוג עם האצבע
  const dial = $('.dial'); let drag = false;
  const at = e => { const r = dial.getBoundingClientRect(), a = Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)); let b = 0; ANG.forEach((v, i) => { if (Math.abs(v - a) < Math.abs(ANG[b] - a)) b = i; }); set(b); };
  dial.addEventListener('pointerdown', e => { drag = true; at(e); }); addEventListener('pointermove', e => { if (drag) at(e); if (e.pointerType === 'mouse') Metal.tilt((e.clientX / innerWidth - .5) * .5, (.5 - e.clientY / innerHeight) * .3); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => drag = false);

  $('#pick').addEventListener('submit', e => {
    e.preventDefault(); const s = S.services[pick];
    if (S.whatsapp) { open(`https://wa.me/${S.whatsapp}?text=${encodeURIComponent(`היי, אשמח לקבוע תור: ${s.name}`)}`, '_blank', 'noopener'); return; }
    $('#end').textContent = `בחרת ${s.name}. הוואטסאפ עוד לא מחובר לעמוד, אז לא נקבע תור, לא נשלחו פרטים ולא בוצע תשלום.`; $('#end').scrollIntoView({ block: 'nearest' });
  });
  const img = $('.fb'); (img.decode ? img.decode() : Promise.resolve()).then(() => { if (Metal.init({ img, reduce })) { document.documentElement.classList.add('gl'); Metal.wake(); } }).catch(e => { document.documentElement.classList.remove('gl'); console.error(e); });
})();
