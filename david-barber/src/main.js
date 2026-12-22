(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  document.documentElement.classList.add('js');

  // hero: once the two halves meet, keep one clean image
  const hero = $('.hero');
  $('.hero__half--2').addEventListener('animationend', () => hero.classList.add('is-whole'));

  // menu
  const menu = $('.menu');
  $('.top__menu').onclick = () => menu.showModal();
  menu.onclick = e => { if (e.target.closest('a,button')) menu.close(); };

  // one-time reveals
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); } }), { threshold: .2 });
  $$('.mark--big').forEach(x => seen.observe(x));
  // a clipped element reports no visible area, so the picture is watched through its section
  const pic = $('.cut');
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { pic.classList.add('is-in'); o.disconnect(); } }, { rootMargin: '0px 0px -12% 0px' }).observe(pic.parentElement);

  // services: the photograph follows the pointer or the keyboard
  const services = $$('.service');
  const on = s => services.forEach(x => x.classList.toggle('is-on', x === s));
  services.forEach(s => { s.addEventListener('pointerenter', () => on(s)); s.addEventListener('focusin', () => on(s)); });

  // booking: the sentence on screen is the message that is sent
  const say = $('.book__say'), wa = $('#wa'), sel = $$('select', say);
  const write = () => {
    sel.forEach(s => { s.previousElementSibling.textContent = s.value; });
    const [a, b, c] = sel.map(s => s.value), d = say.dataset;
    wa.href = `https://wa.me/${wa.dataset.phone}?text=${encodeURIComponent(`${d.before} ${a}${d.between} ${b}${d.between} ${c}${d.after}`)}`;
  };
  sel.forEach(s => s.addEventListener('change', write));
  $$('[data-service]').forEach(a => a.addEventListener('click', () => { sel[0].selectedIndex = +a.dataset.service; write(); }));
  write();

  // gallery: arrows and mouse drag; touch uses native scrolling
  const strip = $('.strip'), dir = getComputedStyle(strip).direction === 'rtl' ? -1 : 1, arrows = $$('[data-move]');
  const ends = () => {
    const x = Math.abs(strip.scrollLeft), max = strip.scrollWidth - strip.clientWidth;
    arrows[0].disabled = x < 4; arrows[1].disabled = x > max - 4;
  };
  arrows.forEach(b => { b.onclick = () => strip.scrollBy({ left: b.dataset.move * dir * strip.clientWidth * .6, behavior: 'smooth' }); });
  strip.addEventListener('scroll', ends, { passive: true });
  addEventListener('resize', ends); ends();
  let from = null;
  strip.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { from = [e.clientX, strip.scrollLeft]; strip.classList.add('is-drag'); } });
  addEventListener('pointermove', e => { if (from) strip.scrollLeft = from[1] - (e.clientX - from[0]); });
  addEventListener('pointerup', () => { from = null; strip.classList.remove('is-drag'); });

  // phone: the booking bar appears after the hero and steps aside at the booking section
  const dock = $('.dock'), vis = new Set();
  const dockEye = new IntersectionObserver(es => { es.forEach(e => vis[e.isIntersecting ? 'add' : 'delete'](e.target)); dock.classList.toggle('is-on', !vis.size); });
  [hero, $('.book'), $('.foot')].forEach(x => dockEye.observe(x));
})();
