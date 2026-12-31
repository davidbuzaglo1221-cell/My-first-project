import * as THREE from 'three';
import { std, glow, mesh, box, soft, tube, paint, rnd, live } from './kit.js';
export const W = 6.4, D = 5.4, H = 2.75, LOW = 1.85;
const L = -W / 2, B = -D / 2, PI = Math.PI;
const brass = () => std('#b98a4e', .32, .9), dark = () => std('#1d1a19', .6), steel = () => std('#8d9296', .35, .85), white = () => std('#e9e4da', .6);
const lamp = (kit, p, x, z, ry = 0) => { tube(.14, .03, dark(), x, .015, z, p); tube(.012, 1.5, brass(), x, .76, z, p); tube(.17, .22, glow('#ffd9a8', .9), x, 1.58, z, p, .11, 28).castShadow = false; };
const plant = (kit, p, x, z, s = 1) => { tube(.17 * s, .34 * s, std('#4b4038', .8), x, .17 * s, z, p, .21 * s, 28); kit.put('pachira_aquatica_01', p, x, .3 * s, z, x, .85 * s, { only: /_d$/, solid: true }); };
const rug = (p, color, line, x, z, w, d) => { const o = mesh(new THREE.PlaneGeometry(w, d), std('#fff', 1, 0, { map: paint(512, 512 * d / w | 0, (g, a, b) => { g.fillStyle = color; g.fillRect(0, 0, a, b); g.strokeStyle = line; g.lineWidth = 8; g.strokeRect(26, 26, a - 52, b - 52); g.lineWidth = 2; g.strokeRect(42, 42, a - 84, b - 84); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(rnd() * a, rnd() * b, 3, 1); } }) }), x, .012, z, p); o.rotation.x = -PI / 2; o.castShadow = false; return o; };

// ---- floors ----
const floors = {
  checker: () => paint(1400, 1180, (g, w, h) => { const n = 100; for (let y = 0; y < h / n; y++) for (let x = 0; x < w / n; x++) { const d = (x + y) % 2, v = (rnd() - .5) * 9; g.fillStyle = d ? `rgb(${52 + v},${43 + v},${37 + v})` : `rgb(${168 + v},${152 + v},${132 + v})`; g.fillRect(x * n, y * n, n - 2, n - 2); } }),
  wood: (r, gg, b) => paint(1400, 1180, (g, w, h) => { g.fillStyle = `rgb(${r * .5},${gg * .5},${b * .5})`; g.fillRect(0, 0, w, h); for (let y = 0, row = 0; y < h; y += 34, row++) for (let x = -(row * 137 % 260); x < w; x += 260) { const v = (rnd() - .5) * 22; g.fillStyle = `rgb(${r + v},${gg + v},${b + v})`; g.fillRect(x, y, 258, 32); for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x + rnd() * 200, y + rnd() * 32, 30 + rnd() * 90, 1); } } }),
  rubber: () => paint(1400, 1180, (g, w, h) => { g.fillStyle = '#33383a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = ['#454c4e', '#262a2b', '#5CC79A'][i % 23 ? i % 2 : 2]; g.globalAlpha = .55; g.fillRect(rnd() * w, rnd() * h, 3, 3); } g.globalAlpha = 1; g.strokeStyle = '#25292a'; g.lineWidth = 3; for (let x = 0; x < w; x += 218) g.strokeRect(x, -5, 218, h + 9); g.strokeRect(-5, h / 2, w + 9, h); }),
  carpet: c => paint(1024, 860, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)'; g.fillRect(rnd() * w, rnd() * h, 3, 2); } }),
  tile: (c, l, n = 118) => paint(1400, 1180, (g, w, h) => { g.fillStyle = l; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) { g.fillStyle = c; g.fillRect(x + 2, y + 2, n - 4, n - 4); g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .07})`; g.fillRect(x + 2, y + 2, n - 4, n - 4); } }),
};
const THEME = {
  barber: { wall: '#a98a6c', wain: '#4a2f20', trim: '#4a2f20', floor: () => floors.checker(), light: '#ffb878' },
  journey: { wall: '#37322c', wain: '#1f1b18', trim: '#8c6d3a', floor: () => floors.wood(84, 62, 44), light: '#ffcf8e' },
  fitness: { wall: '#a5b3ab', wain: '#3f4b47', trim: '#5CC79A', floor: () => floors.rubber(), light: '#dff5e8' },
  video: { wall: '#5e2029', wain: '#2c1216', trim: '#2c1216', floor: () => floors.carpet('#3a2b2d'), light: '#ffb0a0' },
  system: { wall: '#2f4766', wain: '#1b2838', trim: '#5f86b8', floor: () => floors.tile('#59626e', '#39414b'), light: '#b8d2ff' },
  site: { wall: '#b9785c', wain: '#d9c4ae', trim: '#7c3f2b', floor: () => floors.wood(168, 128, 92), light: '#ffd0ac' },
};

// ---- logos: each lights up while someone in its room works ----
const logoMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .3, metalness: .45, emissive: c, emissiveIntensity: .1 });
const curve = (f, closed, n = 160) => new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => f(i / (closed ? n : n - 1))), closed);
const LOGO = {
  journey(g, m) { mesh(new THREE.TubeGeometry(curve(t => { const a = t * 2 * PI, k = 1 / (1 + Math.sin(a) ** 2); return new THREE.Vector3(.62 * Math.cos(a) * k, .62 * Math.sin(a) * Math.cos(a) * k * 1.25, Math.sin(a) * .035); }, true), 220, .05, 16, true), m, 0, 0, 0, g); },
  fitness(g, m) {
    const arc = (a, b, r, mat) => mesh(new THREE.TubeGeometry(curve(t => new THREE.Vector3(Math.cos(a + (b - a) * t) * r, Math.sin(a + (b - a) * t) * r, 0), false, 60), 80, .045, 12), mat, 0, 0, 0, g);
    arc(PI * 1.2, PI * .38, .42, m); arc(PI * .32, -PI * .2, .42, std('#4b5753', .5)); const n = box(.045, .34, .035, m, .075, .13, 0, g); n.rotation.z = -.5; mesh(new THREE.SphereGeometry(.07, 20, 14), m, 0, 0, 0, g);
  },
  video(g, m) {
    const s = new THREE.Shape(); s.moveTo(-.13, -.2); s.lineTo(.22, 0); s.lineTo(-.13, .2); s.closePath();
    mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelSize: .02, bevelThickness: .02, bevelSegments: 3 }), m, 0, 0, -.02, g);
    for (const y of [-.34, .34]) box(1.06, .035, .05, m, 0, y, 0, g); for (const x of [-.51, .51]) box(.035, .7, .05, m, x, 0, 0, g);
    for (const x of [-.4, .4]) for (let i = -2; i < 3; i++) box(.08, .06, .04, m, x, i * .125, 0, g);
  },
  system(g, m) {
    mesh(new THREE.OctahedronGeometry(.17), m, 0, 0, 0, g);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6, x = Math.cos(a) * .42, y = Math.sin(a) * .42; mesh(new THREE.SphereGeometry(.07, 20, 14), m, x, y, 0, g); const b = box(.3, .025, .025, m, x / 2, y / 2, 0, g); b.rotation.z = a; }
  },
  site(g, m) {
    for (const [w, h, x, y] of [[1, .035, 0, .33], [1, .035, 0, .19], [1, .035, 0, -.33], [.035, .66, -.5, 0], [.035, .66, .5, 0]]) box(w, h, .05, m, x, y, 0, g);
    for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(.03, 12, 10), m, -.42 + i * .09, .26, 0, g);
    const s = new THREE.Shape([[0, 0], [0, -.34], [.08, -.26], [.14, -.38], [.19, -.355], [.135, -.24], [.24, -.24]].map(p => new THREE.Vector2(...p)));
    mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), m, -.06, .1, 0, g);
  },
};

// ---- what makes each room its own ----
const DECOR = {
  barber(kit, r, data, fx) {
    const sx = -1.55, back = B, wood = std('#4a2f20', .55), cream = std('#e6d8c3', .6), glass = c => std(c, .15, .1);
    box(1.75, .06, .42, wood, sx, .92, back + .22, r); kit.block(box(1.65, .22, .36, dark(), sx, .78, back + .2, r));
    kit.put('ornate_mirror_01', r, sx, 1.62, back + .035, 0, 1.5);
    const bulbs = new THREE.MeshStandardMaterial({ color: '#fff1dc', roughness: .4, emissive: '#ffc98a', emissiveIntensity: 1 });
    for (const s of [-1, 1]) { box(.07, .98, .03, brass(), sx + s * .52, 1.6, back + .02, r); for (let i = 0; i < 4; i++) { const b = mesh(new THREE.SphereGeometry(.036, 16, 12), bulbs, sx + s * .52, 1.24 + i * .24, back + .06, r); b.castShadow = false; } }
    kit.put('BarberShopChair_01', r, sx, 0, back + 1.3, PI + .32);
    [['#7a4a22', .035, .15, -.7], ['#c9b08a', .03, .12, -.6], ['#35524c', .04, .17, -.48], ['#e6d8c3', .028, .1, .5]].forEach(([c, a, h, x]) => { tube(a, h, glass(c), sx + x, .95 + h / 2, back + .2, r); tube(a * .42, .04, brass(), sx + x, .97 + h, back + .2, r); });
    for (let i = 0; i < 4; i++) soft(.26, .045, .18, .02, cream, sx + .7, .975 + i * .046, back + .22, r).rotation.y = (rnd() - .5) * .12;
    kit.put('wooden_display_shelves_01', r, L + .24, 0, .75); kit.put('side_table_01', r, L + .5, 0, 1.85, .3); kit.put('potted_plant_04', r, L + .5, .55, 1.85, 0, 1.7);
    const bottle = (c, a, h, y, z) => { tube(a, h, glass(c), L + .26, y + h / 2, z, r); tube(a * .45, .035, brass(), L + .26, y + h + .017, z, r); };
    const roll = new THREE.CylinderGeometry(.05, .05, .24, 20); roll.rotateZ(PI / 2);
    for (const [y, z] of [[1.17, .32], [.8, 1.02]]) for (const [dy, dz] of [[.05, 0], [.05, .1], [.05, .2], [.137, .05], [.137, .15]]) mesh(roll, cream, L + .26, y + dy, z + dz, r);
    [['#7a4a22', .036, .16, 1.17, .7], ['#e6d8c3', .032, .12, 1.17, .8], ['#35524c', .04, .18, .8, .34], ['#35524c', .04, .18, .8, .44], ['#7a4a22', .036, .14, 1.17, 1.1], ['#7a4a22', .036, .14, 1.17, 1.2]].forEach(x => bottle(...x));
    const text = std('#f6e7d0', .5, 0, { transparent: true, emissive: '#ffdcae', emissiveIntensity: .35 });
    text.map = text.emissiveMap = paint(1400, 320, (g, w, h) => { g.fillStyle = '#fff'; g.font = '900 230px Frank'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(data.owner, w / 2, h / 2); });
    mesh(new THREE.PlaneGeometry(2.3, .526), text, 1.45, 1.98, back + .012, r).castShadow = false;
    const pole = new THREE.Group(), stripes = paint(256, 512, (g, w, h) => { g.fillStyle = '#efe3cf'; g.fillRect(0, 0, w, h); [data.color, '#3a241a'].forEach((c, i) => { g.fillStyle = c; for (let k = -2; k < 5; k++) { const y = k * 256 + i * 128; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y - 256); g.lineTo(w, y - 192); g.lineTo(0, y + 64); g.fill(); } }); });
    stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map: stripes, roughness: .25, emissiveMap: stripes, emissive: '#fff', emissiveIntensity: 0 });
    tube(.085, .62, m, 0, 0, 0, pole, .085, 32); for (const s of [-1, 1]) { tube(.11, .07, brass(), 0, s * .34, 0, pole, .11, 32); mesh(new THREE.SphereGeometry(.085, 24, 16), brass(), 0, s * .4, 0, pole); box(.05, .05, .16, brass(), 0, s * .34, -.09, pole); }
    pole.position.set(.02, 1.85, back + .18); r.add(live(pole));
    fx.push((k, dt) => { stripes.offset.y -= dt * .32 * k; m.emissiveIntensity = .05 + k * .5; bulbs.emissiveIntensity = .5 + k * 2.4; });
  },
  journey(kit, r) {
    kit.put('wooden_bookshelf_worn', r, L + .95, 0, B + .32); kit.put('wooden_bookshelf_worn', r, L + 2.4, 0, B + .32);
    for (const x of [.95, 2.4]) for (const [y, d] of [[.46, -.5], [.86, -.5], [1.26, -.42], [1.65, -.5]]) kit.put('book_encyclopedia_set_01', r, L + x + d, y, B + .36, 0, 1.08);
    kit.put('mid_century_lounge_chair', r, L + 1, 0, .1, 1.15); kit.put('round_wooden_table_01', r, L + .55, 0, 1.15, 0, .42); lamp(kit, r, L + .4, -.75);
    rug(r, '#2b2420', '#C9A15C', L + 1.35, .35, 2.1, 2.3); kit.put('book_encyclopedia_set_01', r, L + .42, .42, 1.2, .4, 1, { only: /book0[1-3]/ });
  },
  fitness(kit, r) {
    const rub = std('#24282a', .7), mint = std('#5CC79A', .5);
    const rack = new THREE.Group(); for (const x of [-.95, .95]) { box(.06, 1, .5, dark(), x, .5, 0, rack); } for (const [y, z] of [[.42, .06], [.85, -.06]]) { box(1.9, .04, .32, steel(), 0, y, z, rack); for (let i = 0; i < 6; i++) { const x = -.76 + i * .305, a = .055 + i * .006; const bar = tube(.016, .3, steel(), x, y + .1, z, rack); bar.rotation.x = PI / 2; for (const s of [-1, 1]) { const w = tube(a, .09, i % 3 ? rub : mint, x, y + .1, z + s * .12, rack, a, 6); w.rotation.x = PI / 2; } } }
    rack.position.set(L + 1.35, 0, B + .4); r.add(kit.block(rack));
    const bench = new THREE.Group(); soft(.34, .09, 1.25, .04, rub, 0, .46, 0, bench); for (const z of [-.48, .48]) { box(.05, .42, .05, steel(), 0, .21, z, bench); box(.5, .04, .06, steel(), 0, .02, z, bench); }
    for (const s of [-1, 1]) { box(.05, 1.15, .05, steel(), s * .48, .57, -.5, bench); } const bar = tube(.016, 1.9, steel(), 0, 1.1, -.44, bench); bar.rotation.z = PI / 2; for (const s of [-1, 1]) for (const [d, a, m] of [[.72, .22, rub], [.78, .2, mint]]) { const w = tube(a, .05, m, s * d, 1.1, -.44, bench, a, 32); w.rotation.z = PI / 2; }
    bench.position.set(L + 1.25, 0, .35); bench.rotation.y = .12; r.add(kit.block(bench));
    for (let i = 0; i < 3; i++) { const x = L + .4 + i * .32, a = .09 + i * .014; mesh(new THREE.SphereGeometry(a, 24, 18), i === 1 ? mint : rub, x, a, 1.75, r); mesh(new THREE.TorusGeometry(a * .62, .016, 10, 24, PI), steel(), x, a * 1.75, 1.75, r); }
    const mat = tube(.075, .62, mint, L + 2.75, .31, B + .3, r); mat.rotation.z = .08; kit.put('football', r, L + .5, 0, B + 1.3, .6, 1, { only: /_inflated/, solid: false }); plant(kit, r, L + 3.2, B + .35, .9);
  },
  video(kit, r) {
    kit.put('projector_screen', r, L + 1.25, 0, B + .62, 0, 1.12); { const o = kit.models.projector_screen; o.traverse(m => { if (m.isMesh) m.material.side = THREE.FrontSide; }); }
    kit.put('modern_wooden_cabinet', r, L + .3, 0, .2, PI / 2, .72); kit.put('filmstrip_projector_8mm', r, L + .32, .49, .35, PI / 2 + .3, 1); kit.put('Television_01', r, L + .34, .49, -.35, PI / 2 + .2, 1);
    const tripod = (x, z, y) => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4, leg = tube(.014, y * 1.06, dark(), Math.cos(a) * .19, y / 2, Math.sin(a) * .19, g); leg.rotation.set(Math.sin(a) * -.36, 0, Math.cos(a) * .36); } g.position.set(x, 0, z); r.add(kit.block(g)); };
    tripod(L + 1.65, .55, 1.1); kit.put('vintage_video_camera', r, L + 1.65, 1.08, .55, PI + .2, 2.3);
    tripod(L + .55, 1.75, 1.45); kit.put('portable_searchlight', r, L + .55, 1.55, 1.75, 2.5, 1.7); tripod(L + 2.95, B + .75, 1.45); kit.put('portable_searchlight', r, L + 2.95, 1.55, B + .75, -.9, 1.7);
  },
  system(kit, r, data, fx) {
    kit.put('steel_frame_shelves_01', r, L + 2.75, 0, B + .32, 0, .085);
    const leds = ['#6fe3a5', '#7fb6ff', '#ffc46b'].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1 }));
    for (let k = 0; k < 2; k++) { const g = new THREE.Group(), x = L + .55 + k * .82; box(.72, 1.9, .7, std('#15191f', .45, .3), 0, .95, 0, g); for (let i = 0; i < 11; i++) { box(.62, .125, .02, std(i % 4 ? '#252c35' : '#323c48', .5, .4), 0, .22 + i * .152, .355, g); for (let j = 0; j < 4; j++) live(box(.018, .018, .01, leds[(i * 3 + j * k + j) % 3], -.25 + j * .04, .22 + i * .152, .37, g)).castShadow = false; } g.position.set(x, 0, B + .42); r.add(kit.block(g)); }
    for (const y of [.52, 1.02, 1.5]) for (let i = 0; i < 2; i++) soft(.32, .17, .28, .015, std(i ? '#46607f' : '#8f8a80', .8), L + 2.55 + i * .4, y + .1, B + .32, r);
    const t = new THREE.Group(); soft(1.5, .05, .8, .02, std('#23303f', .5), 0, .95, 0, t); for (const x of [-.65, .65]) box(.05, .95, .6, steel(), x, .475, 0, t);
    const map = live(mesh(new THREE.PlaneGeometry(1.36, .68), new THREE.MeshBasicMaterial({ toneMapped: false, map: paint(1024, 512, (g, w, h) => { g.fillStyle = '#0d1a2a'; g.fillRect(0, 0, w, h); const p = Array.from({ length: 26 }, () => [60 + rnd() * (w - 120), 50 + rnd() * (h - 100)]); g.strokeStyle = 'rgba(110,165,235,.45)'; g.lineWidth = 2; p.forEach((a, i) => p.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 190) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } })); p.forEach((a, i) => { g.fillStyle = i % 5 ? '#7fb6ff' : '#ffd08a'; g.beginPath(); g.arc(...a, i % 5 ? 7 : 13, 0, 7); g.fill(); }); }) }), 0, .977, 0, t)); map.rotation.x = -PI / 2; map.castShadow = false;
    t.position.set(L + 1.1, 0, .45); r.add(kit.block(t)); plant(kit, r, L + .5, 1.9, .9);
    fx.push((k, dt, time) => { leds.forEach((m, i) => { m.emissiveIntensity = .5 + k * (1.3 + Math.sin(time * (3 + i * 2.3) + i) * 1); }); map.material.color.setScalar(.35 + k * .65); });
  },
  site(kit, r) {
    kit.put('drawer_cabinet', r, L + .8, 0, B + .3, 0, .82); kit.put('GreenChair_01', r, L + .85, 0, .35, 1.1, 1.1); lamp(kit, r, L + .4, -.55); plant(kit, r, L + .5, 1.75, 1);
    rug(r, '#ead9c4', '#b9674a', L + 1.4, .5, 2, 2.2); [1, .1].forEach((z, i) => { kit.put('hanging_picture_frame_01', r, L + .035, 1.3, z, PI / 2, 1.1); const a = mesh(new THREE.PlaneGeometry(.52, .78), std('#fff', .9, 0, { map: paint(260, 390, (g, w, h) => { g.fillStyle = '#efe2cf'; g.fillRect(0, 0, w, h); g.fillStyle = i ? '#2f4766' : '#b9674a'; g.beginPath(); g.arc(130, 150, 78, 0, 7); g.fill(); g.fillStyle = i ? '#c9a15c' : '#7c3f2b'; g.fillRect(40, 250, 180, 90); g.fillStyle = '#efe2cf'; g.beginPath(); g.arc(130, 340, 56, PI, 0); g.fill(); }) }), L + .068, 1.3, z, r); a.rotation.y = PI / 2; });
    for (const [y, x] of [[.36, -.3], [.74, .05], [1.12, -.32]]) { kit.put('book_encyclopedia_set_01', r, L + .8 + x, y, B + .3, 0, .62); tube(.07, .16, std('#b9674a', .7), L + .8 - x, y + .1, B + .3, r, .045); }
    const b = new THREE.Group(); box(1.3, .85, .04, std('#efe6da', .8), 0, 1.15, 0, b); for (const [w, h, x, y, c] of [[.5, .3, -.33, 1.28, '#b9674a'], [.5, .3, .28, 1.28, '#e5b79a'], [.3, .22, -.43, .94, '#2f4766'], [.3, .22, -.05, .94, '#8a9b7a'], [.3, .22, .33, .94, '#c9a15c']]) box(w, h, .012, std(c, .8), x, y, .026, b); for (const s of [-1, 1]) box(.05, 1.6, .05, std('#7c5a3c', .7), s * .62, .8, -.05, b).rotation.x = .06;
    b.position.set(L + 2.45, 0, B + .5); b.rotation.y = -.12; r.add(kit.block(b));
  },
};

/** A work corner whose person faces local +z. Returns the seat and the two lights that show work. */
function desk(kit, r, x, z, color, screens) {
  const s = new THREE.Group(), top = .79; s.position.set(x, 0, z); s.rotation.y = THREE.MathUtils.degToRad(-94); r.add(s);
  kit.put('modern_arm_chair_01', s, 0, 0, .02); const d = kit.put('metal_office_desk', s, 0, 0, .74, PI); d.scale.x = .78;
  const on = new THREE.MeshBasicMaterial({ map: screens, toneMapped: false, color: '#000' }), mark = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: .5 }), mon = new THREE.Group();
  soft(.72, .43, .03, .012, dark(), 0, .33, 0, mon); live(mesh(new THREE.PlaneGeometry(.69, .39), on, 0, .33, -.0165, mon)).rotation.y = PI; live(box(.3, .02, .006, mark, 0, .2, .017, mon));
  box(.05, .2, .03, dark(), 0, .1, .03, mon); box(.24, .012, .17, dark(), 0, .006, .03, mon); mon.position.set(0, top, .86); s.add(mon);
  soft(.42, .018, .14, .008, std('#d9cfc0', .6), 0, top + .01, .5, s); for (let i = 0; i < 4; i++) box(.39, .008, .022, std('#3a2f28', .7), 0, top + .021, .456 + i * .029, s);
  tube(.032, .09, std(color, .5), -.5, top + .045, .5, s, .038, 24);
  return { obj: s, on, mark };
}
function shell(kit, w, d, h, t, map, { left = true } = {}) {
  const r = new THREE.Group(), l = -w / 2, b = -d / 2, wall = std(t.wall, .95), wain = std(t.wain, .6), trim = std(t.trim, .5);
  const f = mesh(new THREE.PlaneGeometry(w, d), std('#fff', .5, 0, { map }), 0, .008, 0, r); f.rotation.x = -PI / 2; f.castShadow = false;
  kit.block(box(w + .15, h, .15, wall, -.075, h / 2, b - .075, r)); box(w, .9, .03, wain, 0, .45, b + .015, r); box(w, .05, .06, trim, 0, .92, b + .03, r); box(w + .17, .05, .19, trim, -.075, h + .02, b - .075, r);
  if (left) { kit.block(box(.15, h, d, wall, l - .075, h / 2, 0, r)); box(.03, .9, d, wain, l + .015, .45, 0, r); box(.06, .05, d, trim, l + .03, .92, 0, r); box(.19, .05, d, trim, l - .075, h + .02, 0, r); }
  return r;
}
export function sign(r, text, color, y, z, w = 1.9) {
  const g = new THREE.Group(); box(w, .5, .07, dark(), 0, 0, 0, g);
  const face = new THREE.MeshBasicMaterial({ toneMapped: false, map: paint(w * 500, 250, (c, a, b) => { c.fillStyle = '#1b1715'; c.fillRect(0, 0, a, b); c.fillStyle = color; c.fillRect(0, b - 14, a, 14); c.fillStyle = '#f6ecdc'; c.font = '700 132px Heebo'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(text, a / 2, b / 2 - 4); }) });
  mesh(new THREE.PlaneGeometry(w - .02, .48), face, 0, 0, .037, g).castShadow = false; const low = y < 2; if (!low) for (const s of [-1, 1]) box(.03, .3, .03, brass(), s * w * .36, -.38, 0, g);
  g.position.set(0, y + (low ? .28 : .52), z); r.add(g);
}
export function buildRoom(kit, data, low, screens) {
  const t = THEME[data.id] ?? { ...THEME.site, wall: data.color }, h = low ? LOW : H, r = shell(kit, W, D, h, t, t.floor()), fx = [];
  (DECOR[data.id] ?? DECOR.site)(kit, r, data, fx);
  if (data.id !== 'barber') {
    const make = LOGO[data.id] ?? LOGO.site, m = logoMat(data.id === 'video' ? '#d8485a' : data.color), g = new THREE.Group(); make(g, m); g.position.set(1.75, low ? 1.38 : 1.78, B + .07); g.scale.setScalar(low ? .98 : 1.25); r.add(live(g));
    fx.push(k => { m.emissiveIntensity = .1 + k * 1.1; });
  }
  sign(r, data.name, data.color, h, B - .07, Math.max(1.9, data.name.length * .185 + .3));
  const light = new THREE.PointLight(t.light, 5, 7.5, 1.7); light.position.set(-.3, 2.35, .3); r.add(light);
  const alarm = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: '#ff3b2f', toneMapped: false }), wh = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
  mesh(new THREE.SphereGeometry(.4, 32, 24), red, 0, 0, 0, alarm); box(.1, .3, .05, wh, 0, .075, .4, alarm); mesh(new THREE.SphereGeometry(.064, 16, 12), wh, 0, -.18, .385, alarm);
  live(alarm).traverse(o => { o.castShadow = o.receiveShadow = false; }); alarm.position.set(0, h + 1.28, B); alarm.visible = false; r.add(alarm);
  const desks = { lead: desk(kit, r, 2.15, -.85, data.color, screens), developer: desk(kit, r, -.55, 1.55, data.color, screens), tester: desk(kit, r, 2.15, 1.55, data.color, screens) };
  return { group: r, light, alarm, desks, fx, k: 0 };
}

// ---- shared places ----
export function buildOffice(kit, owner) {
  const w = 4.6, d = 4.4, r = shell(kit, w, d, LOW, { wall: '#3d342d', wain: '#23190f', trim: '#a67c45' }, floors.wood(112, 80, 54), { left: false }), wal = std('#5a3a24', .4);
  rug(r, '#4a1f22', '#c9a15c', 0, .3, 3.4, 2.6);
  const t = new THREE.Group(); soft(2.3, .07, .95, .025, wal, 0, .76, 0, t); soft(1.9, .5, .05, .02, wal, 0, .47, .3, t); for (const s of [-1, 1]) soft(.42, .73, .8, .02, wal, s * .86, .365, 0, t); box(1.9, .012, .02, brass(), 0, .55, .33, t);
  soft(.7, .012, .45, .005, std('#2a2421', .7), 0, .802, .06, t); tube(.036, .1, std('#c9a15c', .4), .55, .85, -.1, t); t.position.set(0, 0, .25); r.add(kit.block(t));
  kit.put('desk_lamp_arm_01', r, -.9, .88, .2, .9, .8); kit.put('book_encyclopedia_set_01', r, .72, .8, .35, 0, .9, { only: /book0[1-4]/ }); kit.put('modern_arm_chair_01', r, .1, 0, -.75, .15, 1.12);
  kit.put('vintage_cabinet_01', r, -1.6, 0, -d / 2 + .42, 0, .62); kit.put('GreenChair_01', r, -.65, 0, 1.6, PI + .3); kit.put('GreenChair_01', r, .75, 0, 1.6, PI - .3); plant(kit, r, 1.9, -1.75, 1.05);
  const text = std('#f3dcae', .45, 0, { transparent: true, emissive: '#f0c98a', emissiveIntensity: .8 }); text.map = text.emissiveMap = paint(1500, 330, (g, a, b) => { g.fillStyle = '#fff'; g.font = '900 240px Frank'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(owner, a / 2, b / 2); });
  mesh(new THREE.PlaneGeometry(2.35, .52), text, .15, 1.44, -d / 2 + .02, r).castShadow = false;
  sign(r, 'המנהל', '#c9a15c', LOW, -d / 2 - .07, 1.5); const light = new THREE.PointLight('#ffcf96', 13, 7, 1.7); light.position.set(0, 2.3, .4); r.add(light); return r;
}
export function buildCafe(kit, spots) {
  const w = W, d = 4.8, r = shell(kit, w, d, LOW, { wall: '#7d8a76', wain: '#3e4a3d', trim: '#c7ab7f' }, floors.tile('#cbb99e', '#9a8568', 98), {}), top = std('#e8dfcf', .35), wood = std('#6a4a30', .55);
  const c = new THREE.Group(); soft(2.9, .06, .62, .02, top, 0, .95, 0, c); box(2.8, .92, .54, wood, 0, .46, 0, c); for (let i = -6; i < 7; i++) box(.02, .8, .02, std('#4d3421', .6), i * .21, .46, .275, c); c.position.set(-.1, 0, -d / 2 + .4); r.add(kit.block(c));
  const m = new THREE.Group(); soft(.55, .42, .4, .03, steel(), 0, .23, 0, m); box(.5, .06, .1, dark(), 0, .3, .22, m); for (const x of [-.13, .13]) { tube(.03, .06, dark(), x, .25, .23, m); tube(.028, .06, white(), x, .07, .2, m, .036); } m.position.set(-1.05, .98, -d / 2 + .38); r.add(m);
  kit.put('carrot_cake', r, .1, .98, -d / 2 + .42, 0, 1.3); for (let i = 0; i < 4; i++) kit.put('croissant', r, .55 + i % 2 * .22, .985, -d / 2 + .34 + (i > 1) * .15, i, 1.1); kit.put('tea_set_01', r, -.45, .98, -d / 2 + .45, 0, .75);
  for (let i = 0; i < 3; i++) { tube(.008, .5, dark(), -1 + i * .9, 2.42, -d / 2 + .5, r); tube(.13, .15, glow('#ffd29a', 1.3), -1 + i * .9, 2.12, -d / 2 + .5, r, .05, 24).castShadow = false; } box(2.3, .03, .03, dark(), -.1, 2.67, -d / 2 + .5, r); for (const s of [-1, 1]) box(.03, .85, .03, dark(), -.1 + s * 1.14, 2.26, -d / 2 + .5, r);
  kit.put('CoffeeCart_01', r, 2.45, 0, -d / 2 + .75, -.25, .95); plant(kit, r, -2.75, -1.95, 1); plant(kit, r, 2.85, 2, .85);
  kit.put('round_wooden_table_01', r, 1.55, 0, .75); for (const [x, z, n] of [[1.55, .75, 1]]) { kit.put('tea_set_01', r, x, 1, z, 1, .6, { only: /cup_small_01/ }); kit.put('croissant', r, x + .2, 1, z - .1, 1); }
  kit.put('modern_coffee_table_01', r, -1.25, 0, 1.05, PI / 2, 1.05); kit.put('sofa_02', r, -1.25, 0, .15); kit.put('GreenChair_01', r, -2.45, 0, 1.15, PI / 2, 1); kit.put('tea_set_01', r, -1.25, .41, 1.05, .2, .8);
  spots.push([r, 1.55, -.35, 0, 'talk', 'c1', 1], [r, 2.62, .95, -1.75, 'talk', 'c1'], [r, .5, 1.05, 1.85, 'talk', 'c1'], [r, -1.65, .2, 0, 'relaxed', 'c2'], [r, -.85, .2, 0, 'relaxed', 'c2'], [r, -2.42, 1.15, PI / 2, 'relaxed', 'c2'], [r, .55, -1.3, PI - .5, 'drink', 'c3', 1], [r, -.4, -1.28, PI + .4, 'talk', 'c3'], [r, -1.7, 2.05, 1.1, 'talk', 'c4'], [r, -.55, 2.15, -1.2, 'drink', 'c4', 1]);
  sign(r, 'קפיטריה', '#c7ab7f', LOW, -d / 2 - .07); const light = new THREE.PointLight('#ffcb93', 13, 8, 1.7); light.position.set(.2, 2.3, .2); r.add(light); return r;
}
export function buildGames(kit, spots, fx) {
  const w = W, d = 4.8, r = shell(kit, w, d, LOW, { wall: '#4a3a58', wain: '#261f33', trim: '#d4824a' }, floors.carpet('#39304a'), {}), wood = std('#7a4f2d', .5);
  // Table football, built from scratch: rods slide and spin while someone plays.
  const t = new THREE.Group(), field = paint(512, 288, (g, a, b) => { g.fillStyle = '#2f7d4c'; g.fillRect(0, 0, a, b); for (let i = 0; i < 8; i += 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(i * 64, 0, 64, b); } g.strokeStyle = '#e8f2ea'; g.lineWidth = 4; g.strokeRect(8, 8, a - 16, b - 16); g.beginPath(); g.moveTo(a / 2, 8); g.lineTo(a / 2, b - 8); g.stroke(); g.beginPath(); g.arc(a / 2, b / 2, 40, 0, 7); g.stroke(); g.strokeRect(8, 80, 60, 128); g.strokeRect(a - 68, 80, 60, 128); });
  const f = mesh(new THREE.PlaneGeometry(1.3, .72), std('#fff', .8, 0, { map: field }), 0, .8, 0, t); f.rotation.x = -PI / 2; for (const s of [-1, 1]) { box(1.44, .26, .06, wood, 0, .84, s * .39, t); box(.06, .26, .72, wood, s * .69, .84, 0, t); for (const q of [-1, 1]) soft(.1, .72, .1, .015, dark(), s * .6, .36, q * .33, t); } box(1.36, .1, .74, wood, 0, .73, 0, t);
  const rods = Array.from({ length: 6 }, (_, i) => { const g = new THREE.Group(), x = -.5 + i * .2, m = std(i % 2 ? '#c23b3b' : '#e7e0d2', .5); const bar = tube(.009, 1.2, steel(), 0, 0, 0, g); bar.rotation.x = PI / 2; const s = i % 2 ? 1 : -1, grip = tube(.02, .11, dark(), 0, 0, s * .6, g); grip.rotation.x = PI / 2; for (const z of i === 0 || i === 5 ? [0] : [-.2, 0, .2]) { soft(.03, .13, .045, .012, m, 0, -.02, z, g); mesh(new THREE.SphereGeometry(.02, 12, 10), m, 0, .062, z, g); } g.position.set(x, .92, 0); t.add(live(g)); return g; });
  const ball = live(mesh(new THREE.SphereGeometry(.02, 16, 12), white(), 0, .822, 0, t)); t.position.set(-1.35, 0, .55); r.add(kit.block(t));
  // Two arcade cabinets with a small game of our own on screen.
  const c = document.createElement('canvas'); c.width = 160; c.height = 200; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const side = new THREE.Shape([[-.38, 0], [.32, 0], [.32, .82], [.44, .9], [.4, .98], [.08, 1.06], [-.04, 1.5], [.22, 1.58], [.22, 1.82], [-.38, 1.82]].map(p => new THREE.Vector2(...p)));
  [['#d4824a', -.45], ['#4f8fb8', .45]].forEach(([col, x], i) => {
    const g = new THREE.Group(); const body = mesh(new THREE.ExtrudeGeometry(side, { depth: .66, bevelEnabled: false }), std('#1d1a22', .55), .33, 0, 0, g); body.rotation.y = -PI / 2; for (const s of [-1, 1]) { const p = mesh(new THREE.ExtrudeGeometry(side, { depth: .03, bevelEnabled: false }), std(col, .5), s * .345 + .015, 0, 0, g); p.rotation.y = -PI / 2; }
    const scr = live(mesh(new THREE.PlaneGeometry(.52, .44), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 1.285, .038, g)); scr.rotation.x = -.27; scr.castShadow = false;
    const head = live(mesh(new THREE.PlaneGeometry(.6, .2), new THREE.MeshBasicMaterial({ toneMapped: false, map: paint(300, 100, (q, a, b) => { q.fillStyle = col; q.fillRect(0, 0, a, b); q.fillStyle = '#fff5e4'; q.font = '700 58px Heebo'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.direction = 'rtl'; q.fillText(i ? 'צוללת' : 'חללית', a / 2, b / 2); }) }), 0, 1.7, .222, g)); head.castShadow = false;
    tube(.012, .1, steel(), -.14, 1.05, .26, g); mesh(new THREE.SphereGeometry(.028, 14, 10), std('#c23b3b', .4), -.14, 1.1, .26, g); for (let k = 0; k < 3; k++) tube(.022, .02, std(['#e7c14f', '#5CC79A', '#c23b3b'][k], .4), .02 + k * .075, 1.015, .28, g);
    g.position.set(x - 1.4, 0, -d / 2 + .45); r.add(kit.block(g));
  });
  kit.put('sofa_03', r, 1.55, 0, -1.65); kit.put('sofa_02', r, 2.7, 0, .2, -PI / 2); kit.put('modern_coffee_table_01', r, 1.35, 0, -.2, PI / 2, 1.1); kit.put('chess_set', r, 1.2, .43, -.2, .2, .8); kit.put('gamepad', r, 1.75, .43, -.15, .5, .55); rug(r, '#2b2338', '#d4824a', 1.4, -.3, 2.9, 2.5);
  kit.put('dartboard', r, .2, 1.45, -d / 2 + .02); kit.put('boombox', r, 2.75, .0, 1.65, -1.2, 1); plant(kit, r, -2.85, 2, .95);
  spots.push([r, -1.35, 1.32, PI, 'play', 'g1'], [r, -1.35, -.2, 0, 'play', 'g1'], [r, -1.85, -1.15, PI, 'play', 'g2'], [r, -.95, -1.15, PI, 'play', 'g3'], [r, 1, -1.58, 0, 'relaxed', 'g4'], [r, 1.75, -1.58, 0, 'relaxed', 'g4'], [r, 2.62, -.15, -PI / 2, 'relaxed', 'g4'], [r, 2.62, .5, -PI / 2, 'relaxed', 'g4'], [r, .55, 1.7, 1.4, 'talk', 'g5'], [r, 1.65, 1.8, -1.6, 'talk', 'g5', 1]);
  const q = c.getContext('2d'); let drawn = 0;
  fx.push((busy, dt, time) => {
    if (busy('g1')) rods.forEach((g, i) => { g.position.z = Math.sin(time * (1.3 + i * .23) + i) * .07; g.rotation.z = Math.sin(time * (2.1 + i * .3) + i * 2) ** 5 * 1.4; }), ball.position.set(Math.sin(time * 1.9) * .55, .822, Math.sin(time * 2.7 + 1) * .28);
    if (time - drawn < .1) return; drawn = time; q.fillStyle = '#0c1024'; q.fillRect(0, 0, 160, 200); for (let i = 0; i < 40; i++) { q.fillStyle = i % 3 ? '#5b6ea8' : '#fff'; q.fillRect(i * 37 % 160, (i * 53 + time * (20 + i % 3 * 22)) % 200, 2, 2); }
    for (let i = 0; i < 12; i++) { q.fillStyle = ['#5CC79A', '#e7c14f', '#d4824a'][i / 4 | 0]; q.fillRect(22 + i % 4 * 30 + Math.sin(time) * 14, 26 + (i / 4 | 0) * 20, 16, 9); } const x = 72 + Math.sin(time * 1.4) * 50; q.fillStyle = '#e9f0ff'; q.fillRect(x, 176, 18, 7); q.fillRect(x + 7, 169, 4, 7); q.fillStyle = '#ff6b5a'; q.fillRect(x + 8, 160 - time * 190 % 120, 2, 8); tex.needsUpdate = true;
  });
  sign(r, 'חדר משחקים', '#d4824a', LOW, -d / 2 - .07, 2.3); const light = new THREE.PointLight('#ffb98c', 12, 8, 1.7); light.position.set(.2, 2.3, .2); r.add(light); return r;
}
