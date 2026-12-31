import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Kit, Ground, std, mesh, box, paint, rnd } from './kit.js';
import { buildRoom, buildOffice, buildCafe, buildGames, W, D } from './rooms.js';
import { Cast } from './people.js';
import { Panel, clock, status } from './ui.js';

const $ = id => document.getElementById(id), canvas = $('scene'), note = $('note'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); let ratio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(ratio); renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#14100d'); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .24;
const camera = new THREE.PerspectiveCamera(28, 1, .5, 160), orbit = new OrbitControls(camera, canvas);
Object.assign(orbit, { enableDamping: true, screenSpacePanning: false, minDistance: 2.4, maxDistance: 110, minPolarAngle: .25, maxPolarAngle: 1.38 });
const key = new THREE.DirectionalLight('#ffe2bf', 1.05); key.position.set(11, 21, 13); key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 4, far: 50 }); key.shadow.bias = -.0005; key.shadow.normalBias = .03; key.shadow.radius = 3;
const deskLight = new THREE.PointLight('#bcd4ff', 0, 2.2, 2); scene.add(key, deskLight);

const PITCH = 7.55, ROWZ = 7.15, floor = new THREE.Group(), rooms = new Map(), people = new Map(), spots = [], gameFx = [];
let ground, data, panel, view = { type: 'all' }, move = null;

function build(kit, d, screens) {
  const wood = paint(2048, 2048, (g, w, h) => { for (let y = 0, r = 0; y < h; y += 32, r++) for (let x = -(r * 173 % 320); x < w; x += 320) { const v = (rnd() - .5) * 16; g.fillStyle = `rgb(${96 + v},${72 + v},${52 + v})`; g.fillRect(x, y, 319, 31); } });
  const X = 11.6, Z = 10.6, base = box(X * 2, .4, Z * 2, std('#2a201a', .9), 0, -.21, 0, floor); base.castShadow = false; const top = mesh(new THREE.PlaneGeometry(X * 2, Z * 2), std('#fff', .55, 0, { map: wood }), 0, 0, 0, floor); top.rotation.x = -Math.PI / 2; top.castShadow = false;
  const fade = paint(256, 256, g => { const r = g.createRadialGradient(128, 128, 60, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  const table = mesh(new THREE.CircleGeometry(30, 64), std('#2a2019', 1, 0, { transparent: true, alphaMap: fade }), 0, -.42, 0, scene); table.rotation.x = -Math.PI / 2; table.castShadow = false;
  d.rooms.forEach((r, i) => { const low = i > 2, room = buildRoom(kit, { ...r, owner: d.owner }, low, screens); room.center = new THREE.Vector3((i % 3 - 1) * PITCH, 0, low ? ROWZ : -ROWZ); room.group.position.copy(room.center); floor.add(room.group); rooms.set(r.id, room); });
  const cafe = buildCafe(kit, spots), boss = buildOffice(kit, d.owner), games = buildGames(kit, spots, gameFx); cafe.position.set(-PITCH, 0, .1); boss.position.set(0, 0, .1); games.position.set(PITCH, 0, .1); floor.add(cafe, boss, games);
  scene.add(floor); floor.updateWorldMatrix(true, true); ground = new Ground(-X, -Z, X, Z); const b = new THREE.Box3(); for (const o of kit.solids) { b.setFromObject(o); ground.rect(b.min.x, b.min.z, b.max.x, b.max.z); }
  const v = new THREE.Vector3(); spots.forEach((s, i) => { const [g, x, z, ry, pose, group, drink] = s; g.localToWorld(v.set(x, 0, z)); spots[i] = { x: v.x, z: v.z, ry, pose, group, drink, who: null }; });
  for (const room of rooms.values()) for (const k of Object.values(room.desks)) { k.obj.getWorldPosition(v); k.seat = { x: v.x, z: v.z, ry: k.obj.rotation.y, pose: 'sit' }; }
  kit.merge(floor);
}

// ---- where everyone should be ----
const leave = a => { if (a.spot) { a.spot.who = null; a.spot = null; } };
function send(a, end, instant) {
  if (instant || calm) { a.body.place(end); return; }
  const p = a.body.root.position, path = ground.path([p.x, p.z], [end.x, end.z]); path ? a.body.walk(path, end) : a.body.place(end);
}
function rest(a, instant) {
  const open = spots.filter(s => !s.who); if (!open.length) return; const near = open.filter(s => spots.some(o => o.group === s.group && o.who)), from = near.length && rnd() < .65 ? near : open;
  const s = from[rnd() * from.length | 0]; leave(a); s.who = a; a.spot = s; a.until = clockNow + 45 + rnd() * 70; send(a, s, instant);
}
function assign(a, instant) {
  const p = a.data, room = rooms.get(a.room), busy = p.state !== 'idle'; a.body.working = p.state === 'working';
  if (p.role === 'guest') { a.body.root.visible = busy; if (busy && !a.busy) { const c = room.center; a.body.place({ x: c.x + .5, z: c.z - .7, ry: Math.PI / 2, pose: 'talk' }); } a.busy = busy; return; }
  if (busy === a.busy) return; a.busy = busy;
  if (busy) { leave(a); send(a, room.desks[p.role].seat, instant); } else rest(a, instant);
}
let clockNow = 0, talkAt = 0;
function social() {
  if (clockNow < talkAt) return; talkAt = clockNow + 5 + rnd() * 5; const groups = new Map();
  for (const s of spots) if (s.who && !s.who.body.walking) groups.set(s.group, [...groups.get(s.group) ?? [], s]);
  for (const g of groups.values()) { const standing = g.filter(s => s.pose === 'talk' || s.pose === 'drink'), talker = standing[rnd() * standing.length | 0]; for (const s of standing) s.who.body.pose = g.length < 2 ? (s.drink ? 'drink' : 'idle') : s === talker ? 'talk' : s.drink ? 'drink' : rnd() < .25 ? 'laugh' : 'listen'; }
  for (const a of people.values()) if (a.spot && !a.body.walking && clockNow > a.until) { rest(a); break; }
}
function apply(d, instant) {
  data = d; panel.render(d);
  for (const r of d.rooms) { const room = rooms.get(r.id); room.busy = r.people.some(p => p.state === 'working'); room.waiting = r.people.some(p => p.state === 'waiting'); room.alarm.visible = room.waiting; for (const p of r.people) { const a = people.get(p.id); a.data = p; a.room = r.id; assign(a, instant); } }
}

// ---- camera ----
const wide = () => innerWidth > 860, frameRect = () => { const w = innerWidth, h = innerHeight; if (wide()) return { l: document.body.classList.contains('show-card') ? 356 : 0, r: 304, t: 0, b: 0 }; return { l: 0, r: 0, t: 64, b: document.body.classList.contains('show-card') ? h * .52 : 0 }; };
const probe = new THREE.PerspectiveCamera(28, 1, .1, 200);
/** Closest camera that keeps these corners inside the part of the screen no panel covers. */
function fit(corners, dir, fill = .95) {
  const q = frameRect(), vw = innerWidth - q.l - q.r, vh = innerHeight - q.t - q.b, tan = Math.tan(THREE.MathUtils.degToRad(14)); probe.aspect = vw / vh; probe.updateProjectionMatrix();
  const target = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).divideScalar(corners.length), v = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(); let dist = 30;
  for (let i = 0; i < 14; i++) { probe.position.copy(target).addScaledVector(dir, dist); probe.lookAt(target); probe.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const c of corners) { v.copy(c).project(probe); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } right.setFromMatrixColumn(probe.matrixWorld, 0); up.setFromMatrixColumn(probe.matrixWorld, 1); target.addScaledVector(right, (x0 + x1) / 2 * tan * dist * probe.aspect).addScaledVector(up, (y0 + y1) / 2 * tan * dist); dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / fill; }
  // Same picture on the full canvas: step back by the height ratio and slide so the free area is centred.
  dist *= innerHeight / vh; const px = 2 * tan * dist / innerHeight; target.addScaledVector(right, -((q.l + vw / 2) - innerWidth / 2) * px).addScaledVector(up, ((q.t + vh / 2) - innerHeight / 2) * px);
  return { target, pos: target.clone().addScaledVector(dir, dist) };
}
const boxOf = (c, x, y, z) => [-1, 1].flatMap(a => [0, 1].flatMap(b => [-1, 1].map(d => new THREE.Vector3(c.x + a * x, b * y, c.z + d * z)))), DIR = { tall: new THREE.Vector3(.1, 1.9, 1).normalize(), all: new THREE.Vector3(.16, .98, 1).normalize(), room: new THREE.Vector3(.3, .86, 1).normalize() };
function goal() {
  if (view.type === 'room') return fit(boxOf(rooms.get(view.id).center, W / 2, 2.9, D / 2), DIR.room);
  if (view.type === 'person') { const a = people.get(view.id), p = a.body.root.position, sit = a.busy && a.data.role !== 'guest', d = sit ? new THREE.Vector3(.1, .5, 1) : new THREE.Vector3(Math.sin(a.body.ry) * .6 + .15, .5, Math.max(.45, Math.cos(a.body.ry))); return fit(boxOf({ x: p.x - (sit ? .35 : 0), z: p.z }, sit ? .95 : .7, 1.75, .5), d.normalize(), .82); }
  return fit([...boxOf({ x: 0, z: 0 }, 11.6, 0, 10.6), new THREE.Vector3(-11, 3.7, -9.9), new THREE.Vector3(11, 3.7, -9.9)], innerWidth < innerHeight ? DIR.tall : DIR.all, .97);
}
function show(next, instant) {
  view = next; const person = next.type === 'person'; panel.card(person ? next.id : null); panel.select(next.type === 'all' ? null : next.id); $('back').hidden = next.type === 'all'; const to = goal();
  if (instant || calm) { camera.position.copy(to.pos); orbit.target.copy(to.target); move = null; } else move = { t: 0, p0: camera.position.clone(), t0: orbit.target.clone(), ...to };
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); show(view, true); }

// ---- labels ----
const tags = new Map();
function labels() {
  for (const [id, a] of people) {
    const p = a.data, on = a.body.root.visible && (p.state !== 'idle' || view.id === id || view.type === 'room' && view.id === a.room && !a.spot), focus = view.id === id || view.type === 'room' && view.id === a.room; let t = tags.get(id);
    if (!on || (!wide() && view.type === 'all' && p.state !== 'waiting')) { if (t) t.hidden = true; continue; }
    if (!t) { t = document.createElement('button'); t.className = 'tag'; t.append(document.createElement('b'), document.createElement('span')); t.onclick = () => show({ type: 'person', id }); $('tags').append(t); tags.set(id, t); }
    t.hidden = false; t.dataset.state = p.state; t.classList.toggle('small', !focus); const brief = !focus && view.type === 'all' && p.state === 'working', s = brief ? '' : p.state === 'working' && p.since ? `${status(p)} · ${clock(Date.now() - p.since)}` : status(p); if (t.firstChild.textContent !== p.name) t.firstChild.textContent = p.name; if (t.lastChild.textContent !== s) t.lastChild.textContent = s; a.w = t.offsetWidth; a.h = t.offsetHeight;
  }
}
const pv = new THREE.Vector3();
function placeTags() {
  const q = frameRect(), used = [];
  for (const [id, t] of tags) { if (t.hidden) continue; const a = people.get(id), r = a.body.root.position; pv.set(r.x, a.busy && a.data.role !== 'guest' && !a.body.walking ? 1.58 : 2, r.z).project(camera); let x = (pv.x + 1) / 2 * innerWidth - a.w / 2, y = (1 - pv.y) / 2 * innerHeight - a.h; const off = pv.z > 1 || x + a.w < q.l || x > innerWidth - q.r || y + a.h < q.t || y > innerHeight - q.b || view.type !== 'all' && a.data.state === 'working' && a.room !== (view.type === 'room' ? view.id : people.get(view.id).room); t.style.visibility = off ? 'hidden' : 'visible'; if (off) continue; x = Math.min(innerWidth - q.r - a.w - 8, Math.max(q.l + 8, x)); for (const u of used) if (x < u[0] + u[2] && x + a.w > u[0] && y < u[1] + u[3] && y + a.h > u[1]) y = u[1] - a.h - 4; y = Math.max(q.t + 8, y); used.push([x, y, a.w, a.h]); t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
}

// ---- loop ----
const screens = document.createElement('canvas'); screens.width = 640; screens.height = 360; const screenTex = new THREE.CanvasTexture(screens); screenTex.colorSpace = THREE.SRGBColorSpace;
function drawScreen(time) {
  const g = screens.getContext('2d'); g.fillStyle = '#101a24'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#1b2937'; g.fillRect(0, 0, 640, 34); const step = Math.floor(time * 2.2);
  for (let i = 0; i < 11; i++) { const n = i + Math.max(0, step - 10), r = Math.abs(Math.sin(n * 12.9898) * 43758.5) % 1; if (n > step) break; g.fillStyle = ['#7fb2e5', '#e2b98c', '#8fcfa8', '#5f7388'][n % 4]; g.fillRect(28 + n % 3 * 26, 54 + i * 27, (110 + r * 380) * (n === step ? time * 2.2 % 1 : 1), 10); } screenTex.needsUpdate = true;
}
let last = 0, drawn = 0, n = 0, slow = 0, checked = 0;
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000 || 0, dt = Math.min(.05, raw), time = ms / 1000; last = ms; clockNow = time;
  if (raw < .5) { slow += raw; if (++checked === 60) { if (slow / 60 > .026 && ratio > 1) { ratio = Math.max(1, ratio - .35); renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); } slow = checked = 0; } } // weaker machines get fewer pixels, not fewer frames
  if (move) { move.t = Math.min(1, move.t + dt / 1.15); const e = 1 - Math.pow(1 - move.t, 4); camera.position.lerpVectors(move.p0, move.pos, e); orbit.target.lerpVectors(move.t0, move.target, e); if (move.t === 1) move = null; }
  else if (view.type === 'person') { const a = people.get(view.id); if (a.body.walking || a.follow) { const to = goal(), k = 1 - Math.exp(-dt * 3); camera.position.lerp(to.pos, k); orbit.target.lerp(to.target, k); a.follow = a.body.walking || camera.position.distanceTo(to.pos) > .05; } }
  orbit.target.set(THREE.MathUtils.clamp(orbit.target.x, -16, 16), THREE.MathUtils.clamp(orbit.target.y, -6, 6), THREE.MathUtils.clamp(orbit.target.z, -16, 16)); orbit.update();
  if (!calm) social(); for (const a of people.values()) if (a.body.root.visible) a.body.update(calm ? 0 : dt, calm);
  const k = 1 - Math.exp(-dt * 4); let anyone = false;
  for (const [id, room] of rooms) {
    // The light tells the story: a quiet room is dim, a working room is lit.
    room.k += ((room.busy || room.waiting ? 1 : 0) - room.k) * k; room.light.intensity = 4 + room.k * 16; for (const f of room.fx) f(calm ? Math.round(room.k) : room.k, calm ? 0 : dt, calm ? 0 : time); anyone ||= room.busy;
    for (const [role, d] of Object.entries(room.desks)) { const a = people.get(`${id}-${role}`), on = a.busy && !a.body.walking ? 1 : 0; d.v = (d.v ?? 0) + (on - (d.v ?? 0)) * k; d.on.color.setScalar(d.v); d.mark.emissiveIntensity = d.v * 2.2; }
    if (room.waiting) { room.alarm.scale.setScalar(calm ? 1 : 1 + Math.sin(time * 5) * .09); room.alarm.quaternion.copy(camera.quaternion); }
  }
  if (!calm) for (const f of gameFx) f(g => spots.some(s => s.group === g && s.who && !s.who.body.walking), dt, time);
  const who = view.type === 'person' && people.get(view.id); deskLight.intensity = who?.busy && who.data.role !== 'guest' && !who.body.walking ? .35 : 0; if (deskLight.intensity) deskLight.position.copy(who.body.root.position).add(pv.set(Math.sin(who.body.ry) * .7, 1.12, Math.cos(who.body.ry) * .7));
  if (anyone && time - drawn > .08) { drawScreen(calm ? 4 : time); drawn = time; }
  const near = Math.max(.4, camera.position.distanceTo(orbit.target) - 24); if (Math.abs(near - camera.near) > .2) { camera.near = near; camera.updateProjectionMatrix(); } // far views need the depth precision, or thin sheets flicker
  if (n++ % 2 === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); placeTags();
}

// ---- pointer ----
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at = new THREE.Vector3(); let down;
function pick(e) {
  mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mouse, camera); let best = null, bd = 1e9; const cap = new THREE.Box3(), h = new THREE.Vector3();
  for (const [id, a] of people) { if (!a.body.root.visible) continue; const p = a.body.root.position; cap.min.set(p.x - .32, .1, p.z - .32); cap.max.set(p.x + .32, a.busy ? 1.4 : 1.8, p.z + .32); if (ray.ray.intersectBox(cap, h)) { const d = h.distanceTo(camera.position); if (d < bd) { bd = d; best = { type: 'person', id }; } } }
  if (best) return best; if (!ray.ray.intersectPlane(plane, at)) return null; for (const [id, r] of rooms) if (Math.abs(at.x - r.center.x) < W / 2 && at.z < r.center.z + D / 2 && at.z > r.center.z - D / 2 - 1.5) return { type: 'room', id }; return null;
}
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; move = null; }); canvas.addEventListener('wheel', () => { move = null; }, { passive: true });
canvas.addEventListener('pointerup', e => { if (!data || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const t = pick(e); if (t && !(t.type === view.type && t.id === view.id)) show(t); });
canvas.addEventListener('pointermove', e => { if (data && e.pointerType === 'mouse' && !e.buttons) canvas.classList.toggle('hot', !!pick(e)); });
const back = () => view.type === 'person' ? show({ type: 'room', id: people.get(view.id).room }) : show({ type: 'all' });
$('back').onclick = () => show({ type: 'all' }); addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.contains('show-menu') && !wide() ? panel.open(false) : back(); });

// ---- start ----
const stream = new EventSource('/events'); let connected = false, ready = false, latest;
const first = new Promise(r => { stream.onmessage = e => { latest = JSON.parse(e.data); connected = true; if (ready) { note.textContent = ''; apply(latest); } else r(latest); }; }); stream.onerror = () => { if (connected) note.textContent = 'השרת לא מגיב. מה שרואים כאן לא מעודכן.'; connected = false; };
try {
  const d = await first, gltf = new GLTFLoader(), kit = new Kit(gltf), cast = new Cast(gltf, new THREE.TextureLoader()), everyone = d.rooms.flatMap(r => r.people.map(p => ({ room: r.id, ...p, model: p.model ?? 'm12' })));
  const small = () => { if (!wide()) panel.open(false); };
  panel = new Panel({ onAll: () => { show({ type: 'all' }); small(); }, onRoom: id => { show({ type: 'room', id }); small(); }, onPerson: id => { show({ type: 'person', id }); small(); } }); panel.render(d);
  $('closeCard').onclick = back;
  await Promise.all([...['900 40px Frank', '700 40px Heebo', '400 15px Heebo'].map(f => document.fonts.load(f, 'א')), cast.load([...new Set(everyone.map(p => p.model))]),
    kit.load('BarberShopChair_01 ornate_mirror_01 metal_office_desk modern_arm_chair_01 wooden_display_shelves_01 side_table_01 potted_plant_04 wooden_bookshelf_worn book_encyclopedia_set_01 mid_century_lounge_chair round_wooden_table_01 football pachira_aquatica_01 projector_screen modern_wooden_cabinet filmstrip_projector_8mm Television_01 vintage_video_camera portable_searchlight steel_frame_shelves_01 drawer_cabinet GreenChair_01 hanging_picture_frame_01 desk_lamp_arm_01 vintage_cabinet_01 carrot_cake croissant tea_set_01 CoffeeCart_01 modern_coffee_table_01 sofa_02 sofa_03 chess_set gamepad dartboard boombox'.split(' '))]);
  build(kit, d, screenTex); drawScreen(4);
  for (const p of everyone) { const body = cast.make(p.model, p.gender, p.room === 'barber' && p.role === 'lead'); scene.add(body.root); people.set(p.id, { body, data: p, room: p.room, busy: null, spot: null }); }
  apply(latest, true); ready = true; addEventListener('resize', resize); resize(); labels(); setInterval(() => { panel.tick(); }, 1000); setInterval(labels, 250); note.textContent = ''; document.body.classList.add('ready'); requestAnimationFrame(frame);
  window.office = { ready: true, renderer, show, people, spots, ground, rooms, camera };
} catch (e) { console.error(e); note.textContent = 'המשרד לא נטען. רענן את הדף, ואם זה חוזר כתוב לי.'; }
