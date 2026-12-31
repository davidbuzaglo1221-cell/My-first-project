import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { paint } from './kit.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const a = V(), b = V(), c = V(), t = V(), d1 = V(), d2 = V(), q = Q(), q2 = Q(), m = new THREE.Matrix4();

const SPEED = { m: 1.01, f: 1.22 }, SIT = new Set(['sit', 'relaxed']);

/** Loads every body once; people are light copies that share geometry and textures. */
export class Cast {
  constructor(gltf, tex) { this.gltf = gltf; this.tex = tex; this.bodies = {}; this.clips = {}; }
  async load(ids) {
    const get = async (n, srgb) => { const x = await this.tex.loadAsync('/models/people/' + n); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; };
    await Promise.all([...['m', 'f'].map(async g => {
      const { animations } = await this.gltf.loadAsync(`/models/people/clips-${g}.glb`);
      for (const c of animations) if (c.name === 'walk') for (const t of c.tracks) if (t.name === 'Bip01.position') { const n = t.times.length - 1, z0 = t.values[2], z1 = t.values[n * 3 + 2]; for (let i = 0; i <= n; i++) t.values[i * 3 + 2] -= z0 + (z1 - z0) * t.times[i] / t.times[n]; } // walk on the spot; the office moves the person
      this.clips[g] = animations;
    }), ...ids.map(async id => {
      const { scene } = await this.gltf.loadAsync(`/models/people/${id}.glb`), names = new Set(); scene.traverse(o => { if (o.isMesh) names.add(o.material.name); });
      const [hc, hn, bc, bn, op] = await Promise.all([get(id + '-head_color.jpg', 1), get(id + '-head_normal.jpg'), get(id + '-body_color.jpg', 1), get(id + '-body_normal.jpg'), names.has('hair') ? get(id + '-hair.webp', 1) : null]);
      const mats = { head: new THREE.MeshStandardMaterial({ map: hc, normalMap: hn, roughness: .62 }), body: new THREE.MeshStandardMaterial({ map: bc, normalMap: bn, roughness: .82 }) };
      if (op) {
        op.generateMipmaps = false; op.minFilter = THREE.LinearFilter; // smaller mips average the strands away and leave bald patches
        mats.hair = new THREE.MeshStandardMaterial({ map: op, color: new THREE.Color(1.45, 1.38, 1.3), roughness: .9, envMapIntensity: .6, alphaTest: .18, side: THREE.DoubleSide });
        // Hair is made of flat cards facing every way. Light them as one round head, or half turn black.
        mats.hair.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);'); };
      }
      // The files split one body into dozens of pieces over the same vertices: join them back, one per material.
      let body; const parts = {}; scene.traverse(o => { if (o.isMesh) (parts[o.material.name] ??= []).push(o); });
      for (const list of Object.values(parts)) { const [a, ...others] = list; a.geometry = a.geometry.clone(); a.geometry.setIndex(list.flatMap(o => [...o.geometry.index.array])); others.forEach(o => o.removeFromParent()); }
      scene.traverse(o => {
        if (!o.isMesh) return; if (o.material.name === 'body') body = o;
        if (o.material.name === 'hair') {
          const g = o.geometry = o.geometry.clone(), pos = g.attributes.position, n = g.attributes.normal, used = new Set(g.index.array), mid = V(), v = V();
          for (const i of used) mid.add(v.fromBufferAttribute(pos, i)); mid.divideScalar(used.size); mid.y -= 9;
          for (const i of used) { v.fromBufferAttribute(pos, i).sub(mid).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
        }
        o.castShadow = o.receiveShadow = o.material.name !== 'hair'; o.material = mats[o.material.name]; o.frustumCulled = false;
      });
      this.bodies[id] = { scene, body };
    })]);
  }
  /** A barber's leather apron, cut from the front of the body itself so it bends with it. */
  apron(id) {
    const { body } = this.bodies[id], g = body.geometry, p = g.attributes.position, n = g.attributes.normal, keep = [];
    const inside = i => Math.abs(p.getX(i)) < 21 && n.getY(i) < .45 && p.getZ(i) > 58 && p.getZ(i) < 158;
    for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)); if (t.every(inside)) keep.push(...t); }
    const o = g.clone(), uv = new Float32Array(p.count * 2); o.setIndex(keep); const q = o.attributes.position = p.clone();
    for (const i of new Set(keep)) { q.setXYZ(i, p.getX(i) + n.getX(i) * 1.1, p.getY(i) + n.getY(i) * 1.1, p.getZ(i) + n.getZ(i) * 1.1); uv[i * 2] = p.getX(i) / 44 + .5; uv[i * 2 + 1] = (p.getZ(i) - 58) / 100; }
    o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // The pattern is drawn, not cut from triangles, so its edge stays clean.
    const cut = paint(440, 1000, (c, w, h) => { const X = x => (x / 44 + .5) * w, Y = z => h - (z - 58) / 100 * h, shape = () => { c.beginPath(); c.moveTo(X(-10), Y(134)); c.lineTo(X(10), Y(134)); c.quadraticCurveTo(X(11.5), Y(118), X(18.5), Y(110)); c.lineTo(X(18.5), Y(66)); c.lineTo(X(-18.5), Y(66)); c.lineTo(X(-18.5), Y(110)); c.quadraticCurveTo(X(-11.5), Y(118), X(-10), Y(134)); }; c.fillStyle = '#5b3620'; shape(); c.fill(); c.fillRect(X(-9.6), Y(158), 22, 260); c.fillRect(X(7.4), Y(158), 22, 260); c.strokeStyle = '#a9743f'; c.lineWidth = 4; c.setLineDash([9, 6]); c.save(); shape(); c.clip(); c.lineWidth = 26; c.strokeStyle = '#4a2a18'; c.setLineDash([]); shape(); c.stroke(); c.restore(); c.strokeStyle = '#a9743f'; c.lineWidth = 4; c.setLineDash([9, 6]); c.strokeRect(X(-9), Y(99), X(9) - X(-9), 130); });
    const m = new THREE.SkinnedMesh(o, new THREE.MeshStandardMaterial({ map: cut, alphaTest: .5, roughness: .6 })); m.name = 'apron'; m.frustumCulled = false; m.castShadow = true; m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
    body.parent.add(m); m.bind(body.skeleton, body.bindMatrix); return m;
  }
  make(id, gender, apron) {
    const src = this.bodies[id], extra = apron && this.apron(id), body = clone(src.scene), root = new THREE.Group(); if (extra) extra.removeFromParent();
    root.add(body); root.scale.setScalar(.01); return new Person(root, body, this.clips[gender], gender);
  }
}

export class Person {
  constructor(root, body, clips, gender) {
    this.root = root; this.gender = gender; this.type = 0; this.working = false; this.time = Math.random() * 40; this.pose = 'idle'; this.route = null; this.speed = 0; this.ry = 0;
    this.mixer = new THREE.AnimationMixer(body);
    this.act = Object.fromEntries(clips.map(k => { const a = this.mixer.clipAction(k).play(); a.setEffectiveWeight(k.name === 'idle' ? 1 : 0); a.time = Math.random() * k.duration; return [k.name, a]; }));
    this.act.walk.setEffectiveTimeScale(1);
    const g = n => body.getObjectByName('Bip01_' + n); this.head = g('Head'); this.handR = g('R_Hand');
    this.arms = ['L', 'R'].map((s, i) => ({ side: i ? -1 : 1, up: g(s + '_UpperArm'), fore: g(s + '_Forearm'), hand: g(s + '_Hand'), f: [1, 2, 3, 4].map(n => g(`${s}_Finger${n}`)) }));
    this.rest = new Map(this.arms.flatMap(({ up, fore, hand, f }) => [up, fore, hand, ...f]).map(o => [o, o.quaternion.clone()]));
    this.cup = new THREE.Mesh(new THREE.CylinderGeometry(4, 3.2, 9, 20), new THREE.MeshStandardMaterial({ color: '#efe6d8', roughness: .4 })); this.cup.position.set(9, -4, 0); this.cup.rotation.x = Math.PI / 2; this.cup.visible = false; this.handR.add(this.cup);
  }
  get walking() { return !!this.route; }
  place({ x, z, ry, pose }) { this.root.position.set(x, 0, z); this.ry = this.root.rotation.y = ry; this.pose = pose; this.route = null; this.snap = true; }
  /** Walk along `path`, then take the place at its end. */
  walk(path, end) { this.route = path.slice(1).map(p => [...p]); this.end = end; this.pose = 'walk'; this.settle = null; }
  update(dt, still) {
    this.time += dt; const p = this.root.position;
    if (this.route) {
      const [x, z] = this.route[0], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = SPEED[this.gender] * 1.15 * dt; this.ry = Math.atan2(dx, dz);
      if (d <= v) { p.x = x; p.z = z; this.route.shift(); if (!this.route.length) { this.route = null; this.pose = this.end.pose; this.ry = this.end.ry; this.settle = this.end; } } else { p.x += dx / d * v; p.z += dz / d * v; }
    } else if (this.settle) { p.x += (this.settle.x - p.x) * (1 - Math.exp(-dt * 5)); p.z += (this.settle.z - p.z) * (1 - Math.exp(-dt * 5)); }
    const turn = Math.atan2(Math.sin(this.ry - this.root.rotation.y), Math.cos(this.ry - this.root.rotation.y)); this.root.rotation.y += turn * (1 - Math.exp(-dt * 7));
    const snap = still || this.snap, k = snap ? 1 : 1 - Math.exp(-dt * 5); this.snap = false;
    for (const [n, a] of Object.entries(this.act)) { const w = a.getEffectiveWeight(), to = n === this.pose ? 1 : 0; if (w !== to) a.setEffectiveWeight(Math.abs(to - w) < .002 ? to : w + (to - w) * k); }
    this.act.walk.timeScale = 1.15; this.cup.visible = this.pose === 'drink';
    this.type += ((this.working && SIT.has(this.pose) ? 1 : 0) - this.type) * (snap ? 1 : 1 - Math.exp(-dt * 2.6));
    // The mixer skips bones whose value did not change, so undo last frame's reach first or it piles up.
    for (const [bone, rest] of this.rest) bone.quaternion.copy(rest);
    this.mixer.update(dt); for (const [bone, rest] of this.rest) rest.copy(bone.quaternion);
    if (this.type > .01) { this.root.updateWorldMatrix(true, true); for (const arm of this.arms) this.reach(arm); }
  }
  // World-space rotation applied to a bone, eased by weight.
  turn(bone, world, w = 1) {
    bone.parent.getWorldQuaternion(q2);
    const local = q2.clone().invert().multiply(world).multiply(q2);
    const goal = local.multiply(bone.quaternion);
    bone.quaternion.slerp(goal, w); bone.updateWorldMatrix(false, true);
  }
  local(x, y, z, out) { return this.root.localToWorld(out.set(x * 100, y * 100, z * 100)); }
  reach({ side, up, fore, hand, f }) {
    const w = this.type, T = this.time;
    const burst = Math.max(0, Math.sin(T * .9) + .75) / 1.75;           // people type in bursts
    const drift = Math.sin(T * 1.7 + side) * .012 * burst;
    this.local(side * .115 + drift, .872 + Math.sin(T * 9 + side * 2) * .004 * burst, .375, t);
    up.getWorldPosition(a); fore.getWorldPosition(b); hand.getWorldPosition(c);
    const L1 = a.distanceTo(b), L2 = b.distanceTo(c), D = Math.min(a.distanceTo(t), (L1 + L2) * .995);
    const dir = d1.copy(t).sub(a).normalize(), along = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - along * along));
    const pole = this.local(side * .34, .78, .02, V()).sub(a); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = a.clone().addScaledVector(dir, along).addScaledVector(pole, h);
    this.turn(up, q.setFromUnitVectors(d2.copy(b).sub(a).normalize(), elbow.sub(a).normalize()), w);
    fore.getWorldPosition(b); hand.getWorldPosition(c);
    this.turn(fore, q.setFromUnitVectors(d2.copy(c).sub(b).normalize(), t.clone().sub(b).normalize()), w);
    // Palm down, fingers forward.
    hand.getWorldPosition(c);
    const basis = (fwd, across) => { const z = fwd.normalize(), y = V().crossVectors(z, across).normalize(), x = V().crossVectors(y, z); return Q().setFromRotationMatrix(m.makeBasis(x, y, z)); };
    const now = basis(f[1].getWorldPosition(V()).sub(c), f[3].getWorldPosition(V()).sub(f[0].getWorldPosition(V())).multiplyScalar(side));
    const o = this.local(0, 0, 0, V()), fwd = this.local(-side * .16, -.16, 1, V()).sub(o), across = this.local(1, 0, 0, V()).sub(o);
    this.turn(hand, basis(fwd, across.clone()).multiply(now.invert()), w);
    across.normalize();
    f.forEach((bone, i) => {
      const tap = Math.max(0, Math.sin(T * (11 + i * 1.7) + i * 2.1 + side * 1.3)) * .3 * burst;
      this.turn(bone, q.setFromAxisAngle(across, .22 + tap), w);
    });
  }
}
