import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const W = 6, D = 4.4, H = 2.75;
const std = (color, roughness = .8, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
const mesh = (g, mat, x, y, z, parent) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const box = (w, h, d, mat, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

const floorTexture = () => paint(1500, 1100, (g, w, h) => {
  const n = 100;
  for (let y = 0; y < h / n; y++) for (let x = 0; x < w / n; x++) {
    const dark = (x + y) % 2, v = (rnd() - .5) * 9;
    g.fillStyle = dark ? `rgb(${52 + v},${43 + v},${37 + v})` : `rgb(${168 + v},${152 + v},${132 + v})`; g.fillRect(x * n, y * n, n, n);
    for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${dark ? '255,235,210' : '90,65,40'},.035)`; g.fillRect(x * n + rnd() * 90, y * n + rnd() * 95, 10 + rnd() * 40, 1 + rnd() * 3); }
  }
  g.strokeStyle = 'rgba(30,22,17,.75)'; g.lineWidth = 2;
  for (let x = 0; x <= w; x += n) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += n) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
});

export async function buildRoom(gltf, data, owner) {
  const room = new THREE.Group(), set = new THREE.Group();
  const load = async n => { const o = (await gltf.loadAsync(`/models/furniture/${n}/${n}.gltf`)).scene; o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
  const [barber, mirror, desk, chair, shelf, plant, lamp, side] = await Promise.all(['BarberShopChair_01', 'ornate_mirror_01', 'metal_office_desk', 'modern_arm_chair_01', 'wooden_display_shelves_01', 'potted_plant_04', 'industrial_wall_lamp', 'side_table_01'].map(load));
  const put = (o, x, y, z, ry = 0, s = 1, p = room) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); p.add(o); return o; };

  // Shell
  const accent = new THREE.Color(data.color), plaster = std('#a98a6c', .95), wood = std('#4a2f20', .55), brass = std('#b98a4e', .32, .9), dark = std('#1d1714', .6), cream = std('#e6d8c3', .6);
  const base = box(W + .3, .3, D + .3, std('#2a201a', .9), 0, -.155, 0, room); base.castShadow = false;
  const floor = mesh(new THREE.PlaneGeometry(W, D), std('#fff', .42, 0, { map: floorTexture() }), 0, 0, 0, room); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  box(W + .3, H, .15, plaster, 0, H / 2, -D / 2 - .075, room); box(.15, H, D, plaster, -W / 2 - .075, H / 2, 0, room);
  box(W, 1, .03, wood, 0, .5, -D / 2 + .015, room); box(.03, 1, D, wood, -W / 2 + .015, .5, 0, room);
  box(W, .05, .06, wood, 0, 1.02, -D / 2 + .03, room); box(.06, .05, D, wood, -W / 2 + .03, 1.02, 0, room);
  for (let x = -W / 2 + .5; x < W / 2; x += .5) box(.018, .86, .012, dark, x, .5, -D / 2 + .034, room);
  for (let z = -D / 2 + .5; z < D / 2; z += .5) box(.012, .86, .018, dark, -W / 2 + .034, .5, z, room);
  box(W + .3, .12, .15, wood, 0, .06, D / 2 + .075, room); box(.15, .12, D, wood, W / 2 + .075, .06, 0, room);

  // Barber station
  const sx = -1.35, back = -D / 2;
  box(1.75, .06, .42, wood, sx, .92, back + .22, room); box(1.65, .22, .36, dark, sx, .78, back + .2, room);
  put(mirror, sx, 1.62, back + .035, 0, 1.5);
  const bulbs = std('#fff1dc', .4, 0, { emissive: '#ffc98a', emissiveIntensity: 1 });
  for (const s of [-1, 1]) box(.07, .98, .03, brass, sx + s * .52, 1.6, back + .02, room);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(.036, 16, 12), bulbs, sx + s * .52, 1.24 + i * .24, back + .06, room).castShadow = false;
  put(barber, sx, 0, -.95, Math.PI + .32);
  const glass = c => std(c, .15, 0, { transparent: true, opacity: .82 });
  [['#7a4a22', .035, .15, -.7], ['#c9b08a', .03, .12, -.6], ['#35524c', .04, .17, -.48], ['#e6d8c3', .028, .1, .5]].forEach(([c, r, h, x]) => {
    mesh(new THREE.CylinderGeometry(r, r, h, 20), glass(c), sx + x, .95 + h / 2, back + .2, room); mesh(new THREE.CylinderGeometry(r * .42, r * .42, .04, 12), brass, sx + x, .97 + h, back + .2, room);
  });
  const towel = new RoundedBoxGeometry(.26, .045, .18, 3, .02);
  for (let i = 0; i < 4; i++) mesh(towel, cream, sx + .7, .975 + i * .046, back + .22, room).rotation.y = (rnd() - .5) * .12;
  const clipper = new THREE.Group(); mesh(new RoundedBoxGeometry(.05, .04, .16, 3, .015), dark, 0, 0, 0, clipper); box(.045, .015, .03, std('#cfd2d2', .25, 1), 0, .005, -.09, clipper); clipper.position.set(sx + .15, .97, back + .28); clipper.rotation.y = .7; room.add(clipper);

  // Left wall, plants, lamp
  put(shelf, -W / 2 + .24, 0, .75); put(side, -2.45, 0, 1.7, .3); put(plant, -2.45, .55, 1.7, 0, 1.7);
  const bottle = (c, r, h, y, z) => { mesh(new THREE.CylinderGeometry(r, r, h, 20), glass(c), -W / 2 + .26, y + h / 2, z, room); mesh(new THREE.CylinderGeometry(r * .45, r * .45, .035, 12), brass, -W / 2 + .26, y + h + .017, z, room); };
  const roll = new THREE.CylinderGeometry(.05, .05, .24, 20); roll.rotateZ(Math.PI / 2);
  for (const [y, z] of [[1.17, .32], [.8, 1.02]]) for (const [dy, dz] of [[.05, 0], [.05, .1], [.05, .2], [.137, .05], [.137, .15]]) mesh(roll, cream, -W / 2 + .26, y + dy, z + dz, room);
  [['#7a4a22', .036, .16, 1.17, .7], ['#e6d8c3', .032, .12, 1.17, .8], ['#35524c', .04, .18, .8, .34], ['#35524c', .04, .18, .8, .44], ['#7a4a22', .036, .14, 1.17, 1.1], ['#7a4a22', .036, .14, 1.17, 1.2], ['#e6d8c3', .032, .12, .8, .72]].forEach(x => bottle(...x));
  put(lamp, 2.55, 2.05, back + .01, 0, 1.15); mesh(new THREE.SphereGeometry(.062, 20, 16), std('#fff1dc', .4, 0, { emissive: '#ffbf7a', emissiveIntensity: 2.2 }), 2.55, 2.05, back + .09, room).castShadow = false;

  lamp.traverse(o => { if (o.isMesh && /glass|bulb|light/i.test(o.name + o.material.name)) { o.material = std('#ffd9a8', .4, 0, { emissive: '#ffbf7a', emissiveIntensity: 1.6 }); o.castShadow = false; } });

  // Name, logo
  const text = std('#f6e7d0', .5, 0, { transparent: true, emissive: '#ffdcae', emissiveIntensity: .35 });
  text.map = text.emissiveMap = paint(1400, 320, (g, w, h) => { g.fillStyle = '#fff'; g.font = '900 230px Frank'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(owner, w / 2, h / 2); });
  const name = mesh(new THREE.PlaneGeometry(2.3, .526), text, 1.1, 1.98, back + .012, room); name.castShadow = false;
  // Logo: a barber pole. It lights up and turns while someone in the room works.
  const pole = new THREE.Group(), stripes = paint(256, 512, (g, w, h) => {
    g.fillStyle = '#efe3cf'; g.fillRect(0, 0, w, h);
    [accent.getStyle(), '#3a241a'].forEach((c, i) => { g.fillStyle = c; for (let k = -2; k < 5; k++) { const y = k * 256 + i * 128; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y - 256); g.lineTo(w, y - 192); g.lineTo(0, y + 64); g.fill(); } });
  });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  const poleMat = std('#fff', .25, 0, { map: stripes, emissiveMap: stripes, emissive: '#fff', emissiveIntensity: 0 });
  mesh(new THREE.CylinderGeometry(.085, .085, .62, 32), poleMat, 0, 0, 0, pole);
  for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(.11, .11, .07, 32), brass, 0, s * .34, 0, pole); mesh(new THREE.SphereGeometry(.085, 24, 16), brass, 0, s * .4, 0, pole); }
  box(.05, .05, .16, brass, 0, .34, -.09, pole); box(.05, .05, .16, brass, 0, -.34, -.09, pole);
  pole.position.set(-.18, 1.85, back + .18); room.add(pole);

  // Sign above the room
  const sign = new THREE.Group(); box(1.9, .5, .07, dark, 0, 0, 0, sign);
  const face = new THREE.MeshBasicMaterial({ toneMapped: false, map: paint(950, 250, (g, w, h) => { g.fillStyle = '#1d1714'; g.fillRect(0, 0, w, h); g.fillStyle = data.color; g.fillRect(0, h - 12, w, 12); g.fillStyle = '#f6e7d0'; g.font = '700 128px Heebo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(data.name, w / 2, h / 2 - 2); }) });
  mesh(new THREE.PlaneGeometry(1.88, .48), face, 0, 0, .037, sign).castShadow = false;
  for (const s of [-1, 1]) box(.03, .3, .03, brass, s * .7, -.38, 0, sign);
  sign.position.set(0, H + .52, back - .07); room.add(sign);
  const alarm = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: '#ff3b2f', toneMapped: false }), white = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
  mesh(new THREE.SphereGeometry(.27, 32, 24), red, 0, 0, 0, alarm); box(.07, .2, .04, white, 0, .05, .27, alarm); mesh(new THREE.SphereGeometry(.043, 16, 12), white, 0, -.12, .26, alarm);
  alarm.traverse(o => { o.castShadow = false; }); alarm.position.set(0, H + 1.12, back); alarm.visible = false; room.add(alarm);

  // Work corner: local +z is where the person faces
  set.position.set(1.95, 0, .35); set.rotation.y = THREE.MathUtils.degToRad(-94); room.add(set);
  put(chair, 0, 0, .02, 0, 1, set); put(desk, 0, 0, .74, Math.PI, 1, set);
  desk.traverse(o => { if (o.isMesh) { o.material.roughnessMap = null; o.material.roughness = .72; } });
  const top = .79, screenCanvas = document.createElement('canvas'); screenCanvas.width = 640; screenCanvas.height = 360;
  const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenOn = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false, color: '#000' });
  const mon = new THREE.Group(); mesh(new RoundedBoxGeometry(.72, .43, .03, 3, .012), dark, 0, .33, 0, mon); mesh(new THREE.PlaneGeometry(.69, .39), screenOn, 0, .33, -.0165, mon).rotation.y = Math.PI;
  box(.05, .2, .03, dark, 0, .1, .03, mon); box(.24, .012, .17, dark, 0, .006, .03, mon); mon.position.set(0, top, .86); set.add(mon);
  mesh(new RoundedBoxGeometry(.42, .018, .14, 3, .008), std('#d9cfc0', .6), 0, top + .01, .5, set);
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(.022, .008, .022), std('#3a2f28', .7), 56), M = new THREE.Matrix4();
  for (let i = 0; i < 56; i++) keys.setMatrixAt(i, M.makeTranslation(-.182 + (i % 14) * .028, top + .021, .456 + Math.floor(i / 14) * .029)); set.add(keys);
  mesh(new THREE.CylinderGeometry(.038, .032, .09, 24), std(data.color, .5), -.55, top + .045, .5, set);
  return { room, set, pole, stripes, poleMat, bulbs, alarm, screenOn, screenCanvas, screenTex };
}
