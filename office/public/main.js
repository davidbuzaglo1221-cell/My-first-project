import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRoom, H } from './room.js';
import { loadLead } from './character.js';

const $ = id => document.getElementById(id), canvas = $('scene'), tag = $('tag'), note = $('note');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#14100d');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .28;
const camera = new THREE.PerspectiveCamera(30, 1, .3, 90), orbit = new OrbitControls(camera, canvas);
Object.assign(orbit, { enableDamping: true, enablePan: false, minDistance: 2.2, maxDistance: 45, minPolarAngle: .35, maxPolarAngle: 1.4, minAzimuthAngle: -.35, maxAzimuthAngle: 1.1 });

const key = new THREE.DirectionalLight('#ffe2bf', 1.7); key.position.set(4, 7, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 4;
const mirrorLight = new THREE.PointLight('#ffb878', 9, 6, 2), lampLight = new THREE.SpotLight('#ffbe80', 26, 7, .95, .8, 2), screenLight = new THREE.PointLight('#bcd4ff', 0, 2.2, 2);
mirrorLight.position.set(-1.35, 1.65, -1.55); lampLight.position.set(2.5, 2.35, -1.85); lampLight.target.position.set(1.6, .4, .3);
const fade = document.createElement('canvas'); fade.width = fade.height = 256; { const g = fade.getContext('2d'), r = g.createRadialGradient(128, 128, 30, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
const table = new THREE.Mesh(new THREE.CircleGeometry(11, 64), new THREE.MeshStandardMaterial({ color: '#2a2019', roughness: 1, transparent: true, alphaMap: new THREE.CanvasTexture(fade) })); table.rotation.x = -Math.PI / 2; table.position.y = -.31; table.receiveShadow = true;
scene.add(key, mirrorLight, lampLight, lampLight.target, table);

let world, lead, agent = null, state = null, focus = 'all', move = null, connected = false;
const corners = [-3.2, 3.2].flatMap(x => [-2.4, 2.4].flatMap(z => [[x, -.3, z], [x, z < 0 ? H : 0, z]])).concat([[-1, 3.7, -2.3], [1, 3.7, -2.3], [0, 4.3, -2.2]]).map(c => new THREE.Vector3(...c));
const probe = new THREE.PerspectiveCamera(30, 1, .1, 60);
// Closest distance at which the whole room, sign included, stays on screen; re-centred so margins are even.
function fit(dir) {
  probe.aspect = innerWidth / innerHeight; probe.updateProjectionMatrix(); const target = new THREE.Vector3(0, 1.1, 0), v = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(); let dist = 14;
  for (let i = 0; i < 12; i++) {
    probe.position.copy(target).addScaledVector(dir, dist); probe.lookAt(target); probe.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const c of corners) { v.copy(c).project(probe); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const half = Math.tan(Math.PI / 12) * dist; right.setFromMatrixColumn(probe.matrixWorld, 0); up.setFromMatrixColumn(probe.matrixWorld, 1);
    target.addScaledVector(right, (x0 + x1) / 2 * half * probe.aspect).addScaledVector(up, (y0 + y1) / 2 * half);
    dist *= Math.max((x1 - x0) / 2 / .95, (y1 - y0) / 2 / .93);
  }
  return { target, pos: target.clone().addScaledVector(dir, dist) };
}
const views = () => {
  const phone = innerWidth < innerHeight, target = new THREE.Vector3(phone ? 1.68 : 1.5, 1, .32), dir = new THREE.Vector3(-.02, .3, 1).normalize();
  return { all: fit(new THREE.Vector3(.5, .68, 1).normalize()), lead: { target, pos: target.clone().addScaledVector(dir, phone ? 5 : 3.1) } };
};
function go(name, instant) {
  focus = name; $('back').hidden = name === 'all'; tag.dataset.view = name;
  const to = views()[name];
  if (instant || calm) { camera.position.copy(to.pos); orbit.target.copy(to.target); move = null; }
  else move = { t: 0, p0: camera.position.clone(), t0: orbit.target.clone(), ...to };
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); go(focus, true); }
addEventListener('resize', resize);

const pad = n => String(n).padStart(2, '0');
const clock = ms => { const s = Math.max(0, ms / 1000 | 0), h = s / 3600 | 0; return (h ? h + ':' + pad(s / 60 % 60 | 0) : (s / 60 | 0)) + ':' + pad(s % 60); };
function label() {
  if (!world) return;
  tag.dataset.state = state; tag.dataset.view = focus; $('tagName').textContent = world.lead;
  $('tagState').textContent = state === 'working' ? `${agent.activity ?? 'עובד'} · ${clock(Date.now() - agent.since)}` : state === 'waiting' ? 'מחכה לתשובה שלך' : 'פנוי';
  $('tagTask').textContent = state === 'waiting' ? agent.question : state === 'working' ? agent.title ?? '' : '';
}
const rank = { waiting: 0, working: 1, idle: 2 };
function apply(data) {
  const leads = data.rooms[0].agents.filter(a => a.role === 'lead').sort((a, b) => rank[a.state] - rank[b.state] || b.lastAt - a.lastAt);
  agent = leads[0] ?? null; state = agent?.state ?? 'idle';
  world.lead = data.rooms[0].lead; world.anyone = data.rooms[0].agents.some(a => a.state === 'working');
  lead.set(state); world.alarm.visible = state === 'waiting'; label();
}
function drawScreen(time) {
  const g = world.screenCanvas.getContext('2d'); g.fillStyle = '#101a24'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#1b2937'; g.fillRect(0, 0, 640, 34);
  const step = Math.floor(time * 2.2);
  for (let i = 0; i < 11; i++) { const n = i + Math.max(0, step - 10), r = Math.abs(Math.sin(n * 12.9898) * 43758.5) % 1, grow = n === step ? time * 2.2 % 1 : 1; if (n > step) break; g.fillStyle = ['#7fb2e5', '#e2b98c', '#8fcfa8', '#5f7388'][n % 4]; g.fillRect(28 + n % 3 * 26, 54 + i * 27, (110 + r * 380) * grow, 10); }
  world.screenTex.needsUpdate = true;
}

let screen = 0, turn = 0, last = 0, drawn = 0; const p = new THREE.Vector3();
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000 || 0), time = ms / 1000; last = ms;
  if (move) {
    move.t = Math.min(1, move.t + dt / 1.15); const e = 1 - Math.pow(1 - move.t, 4);
    camera.position.lerpVectors(move.p0, move.pos, e); orbit.target.lerpVectors(move.t0, move.target, e); if (move.t === 1) move = null;
  }
  orbit.update(); lead.update(calm ? 0 : dt, calm);
  const on = state === 'idle' ? 0 : 1, k = 1 - Math.exp(-dt * 4); screen += (on - screen) * k; turn += ((world.anyone ? 1 : 0) - turn) * k;
  world.screenOn.color.setScalar(screen); screenLight.intensity = screen * .3;
  if (state === 'working' && time - drawn > .08) { drawScreen(time); drawn = time; }
  if (!calm) world.stripes.offset.y -= dt * .32 * turn;
  world.poleMat.emissiveIntensity = .05 + turn * .5; world.bulbs.emissiveIntensity = .5 + turn * 2.4; mirrorLight.intensity = 1.5 + turn * 9.5;
  // The light tells the story: a quiet room is dim, a working room is lit.
  const lit = Math.max(turn, screen * .8); key.intensity = .75 + lit; lampLight.intensity = 9 + lit * 19; scene.environmentIntensity = .16 + lit * .13;
  if (world.alarm.visible) { world.alarm.scale.setScalar(calm ? 1 : 1 + Math.sin(time * 5) * .09); world.alarm.quaternion.copy(camera.quaternion); }
  renderer.render(scene, camera);
  lead.root.localToWorld(p.set(0, 163, 12)).project(camera); // fixed above the seat: a label that follows the head is hard to tap
  const w = tag.offsetWidth, h = tag.offsetHeight, x = Math.min(innerWidth - w - 10, Math.max(10, (p.x + 1) / 2 * innerWidth - w / 2)), y = Math.max(focus === 'all' ? 10 : 72, (1 - p.y) / 2 * innerHeight - h - 6);
  tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
}

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down;
const hit = e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(mouse, camera); return ray.intersectObject(world.set, true).length > 0; };
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; move = null; });
canvas.addEventListener('pointerup', e => { if (world && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && hit(e)) go('lead'); });
canvas.addEventListener('wheel', () => { move = null; }, { passive: true });
tag.onclick = () => go('lead'); $('back').onclick = () => go('all');
addEventListener('keydown', e => { if (e.key === 'Escape') go('all'); });

const stream = new EventSource('/events');
let pending; const first = new Promise(r => { stream.onmessage = e => { pending = JSON.parse(e.data); connected = true; note.textContent = ''; world ? apply(pending) : r(pending); }; });
stream.onerror = () => { if (connected) note.textContent = 'השרת לא מגיב. מה שרואים כאן לא מעודכן.'; connected = false; };
try {
  const data = await first;
  await Promise.all(['900 40px Frank', '700 40px Heebo', '400 15px Heebo'].map(f => document.fonts.load(f, 'א')));
  const gltf = new GLTFLoader();
  const [w, l] = await Promise.all([buildRoom(gltf, data.rooms[0], data.ownerFull ?? data.owner), loadLead(gltf, new THREE.TextureLoader())]);
  lead = l; w.set.add(lead.root); screenLight.position.set(0, 1.12, .7); w.set.add(screenLight); scene.add(w.room); world = w;
  resize(); apply(pending); drawScreen(4); tag.hidden = false; note.textContent = ''; setInterval(label, 1000); requestAnimationFrame(frame);
  window.office = { ready: true, renderer, go, lead };
} catch (e) { console.error(e); note.textContent = 'החדר לא נטען. רענן את הדף, ואם זה חוזר כתוב לי.'; }
