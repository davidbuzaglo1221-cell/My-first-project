import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const a = V(), b = V(), c = V(), t = V(), d1 = V(), d2 = V(), q = Q(), q2 = Q(), m = new THREE.Matrix4();

export async function loadLead(gltf, tex) {
  const { scene, animations } = await gltf.loadAsync('/models/lead/lead.glb');
  const load = async (n, srgb) => { const x = await tex.loadAsync('/models/lead/' + n); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  const [hc, hn, bc, bn, op] = await Promise.all([load('head_color.jpg', 1), load('head_normal.jpg'), load('body_color.jpg', 1), load('body_normal.jpg'), load('opacity_color.webp', 1)]);
  op.generateMipmaps = false; op.minFilter = THREE.LinearFilter; // smaller mips average the strands away and leave bald patches
  const mats = {
    m014_head: new THREE.MeshStandardMaterial({ map: hc, normalMap: hn, roughness: .62 }),
    m014_body: new THREE.MeshStandardMaterial({ map: bc, normalMap: bn, roughness: .82 }),
    m014_opacity: new THREE.MeshStandardMaterial({ map: op, color: new THREE.Color(1.75, 1.65, 1.55), roughness: .9, envMapIntensity: .6, alphaTest: .18, side: THREE.DoubleSide }),
  };
  // Hair is made of flat cards facing every way. Light them as one round head, or half turn black.
  mats.m014_opacity.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);'); };
  scene.traverse(o => {
    if (!o.isMesh || o.material.name !== 'm014_opacity') return;
    const g = o.geometry = o.geometry.clone(), pos = g.attributes.position, n = g.attributes.normal, used = new Set(g.index.array), mid = new THREE.Vector3(), v = new THREE.Vector3();
    for (const i of used) mid.add(v.fromBufferAttribute(pos, i)); mid.divideScalar(used.size); mid.y -= 9;
    for (const i of used) { v.fromBufferAttribute(pos, i).sub(mid).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  });
  scene.traverse(o => { if (o.isMesh) { o.material = mats[o.material.name]; o.castShadow = o.receiveShadow = o.material !== mats.m014_opacity; o.frustumCulled = false; } });
  const root = new THREE.Group(); root.add(scene); root.scale.setScalar(.01);
  return new Lead(root, scene, animations);
}

class Lead {
  constructor(root, body, clips) {
    this.root = root; this.type = 0; this.state = 'idle'; this.time = 0;
    this.mixer = new THREE.AnimationMixer(body);
    this.act = Object.fromEntries(clips.map(k => [k.name, this.mixer.clipAction(k).play()]));
    this.act.sit.setEffectiveWeight(0); this.act.relaxed.setEffectiveWeight(1);
    const g = n => body.getObjectByName('Bip01_' + n);
    this.head = g('Head');
    this.arms = ['L', 'R'].map((s, i) => ({ side: i ? -1 : 1, up: g(s + '_UpperArm'), fore: g(s + '_Forearm'), hand: g(s + '_Hand'),
      f: [1, 2, 3, 4].map(n => g(`${s}_Finger${n}`)) }));
    this.rest = new Map(this.arms.flatMap(({ up, fore, hand, f }) => [up, fore, hand, ...f]).map(o => [o, o.quaternion.clone()]));
  }
  set(state) { this.state = state; }
  update(dt, snap) {
    this.time += dt;
    const typing = this.state === 'working' ? 1 : 0, k = snap ? 1 : 1 - Math.exp(-dt * 2.6);
    this.type += (typing - this.type) * k;
    const upright = this.act.sit.getEffectiveWeight() + ((this.state === 'idle' ? 0 : 1) - this.act.sit.getEffectiveWeight()) * k;
    this.act.sit.setEffectiveWeight(upright); this.act.relaxed.setEffectiveWeight(1 - upright);
    // The mixer skips bones whose value did not change, so undo last frame's reach first or it piles up.
    for (const [bone, rest] of this.rest) bone.quaternion.copy(rest);
    this.mixer.update(dt);
    for (const [bone, rest] of this.rest) rest.copy(bone.quaternion);
    this.root.updateWorldMatrix(true, true);
    if (this.type > .01) for (const arm of this.arms) this.reach(arm);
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
