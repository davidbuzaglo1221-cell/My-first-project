import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshoptSimplifier as Simple } from 'three/addons/libs/meshopt_simplifier.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const pool = new Map();
/** Same look = same material, so the whole floor can be merged into a few draw calls. */
export function std(color, roughness = .8, metalness = 0, x) {
  if (x) return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
  const k = [color, roughness, metalness].join();
  if (!pool.has(k)) pool.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return pool.get(k);
}
export const glow = (color, intensity = 1.6) => { const k = 'g' + color + intensity; if (!pool.has(k)) pool.set(k, new THREE.MeshStandardMaterial({ color, roughness: .4, emissive: color, emissiveIntensity: intensity })); return pool.get(k); };
export const mesh = (g, mat, x, y, z, parent) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
export const box = (w, h, d, mat, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
export const soft = (w, h, d, r, mat, x, y, z, p) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, p);
export const tube = (r, h, mat, x, y, z, p, r2 = r, n = 20) => mesh(new THREE.CylinderGeometry(r2, r, h, n), mat, x, y, z, p);
/** Anything that moves, lights up or is switched on and off stays out of the merge. */
export const live = o => { o.traverse(x => { x.userData.live = true; }); return o; };
export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let seed = 7; export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export class Kit {
  constructor(gltf) { this.gltf = gltf; this.models = {}; this.solids = []; }
  /** Scanned props carry far more triangles than this distance can show: keep the shape, drop the rest. */
  slim(g, leafy) {
    const n = g.index.count; if (n < 1800) return g; const p = g.attributes.position, flat = p.isInterleavedBufferAttribute || !(p.array instanceof Float32Array) ? Float32Array.from({ length: p.count * 3 }, (_, i) => p.getComponent(i / 3 | 0, i % 3)) : p.array;
    const [index] = Simple.simplify(new Uint32Array(g.index.array), flat, 3, Math.floor(Math.max(n * (leafy ? .45 : .2), 1500) / 3) * 3, leafy ? .02 : .012); const o = g.clone(); o.setIndex([...index]); return o;
  }
  async load(names) {
    await Simple.ready;
    await Promise.all(names.map(async n => {
      const o = (await this.gltf.loadAsync(`/models/furniture/${n}/${n}.gltf`)).scene;
      o.traverse(m => { if (m.isMesh) { if (n !== 'projector_screen') m.geometry = this.slim(m.geometry, /pachira/.test(n)); m.castShadow = m.receiveShadow = true; } }); this.models[n] = o;
    }));
  }
  /** Places a copy. `only` keeps the parts whose name matches; solid things block walking. */
  put(name, p, x, y, z, ry = 0, s = 1, { only, solid = y < .3 } = {}) {
    const o = this.models[name].clone(), wrap = new THREE.Group();
    if (only) [...o.children].forEach(c => { if (!only.test(c.name)) o.remove(c); else c.position.set(0, c.position.y, 0); });
    wrap.add(o); wrap.position.set(x, y, z); wrap.rotation.y = ry; wrap.scale.setScalar(s); p.add(wrap); if (solid) this.solids.push(wrap); return wrap;
  }
  block(o) { this.solids.push(o); return o; }
  merge(root) {
    root.updateWorldMatrix(true, true); const groups = new Map(), gone = [];
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.live || Array.isArray(o.material)) return;
      const k = o.material.uuid + o.castShadow; if (!groups.has(k)) groups.set(k, { m: o.material, cast: o.castShadow, list: [] });
      const g = new THREE.BufferGeometry(), n = o.geometry.attributes.position.count;
      for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, o.geometry.attributes[a] ? new THREE.BufferAttribute(Float32Array.from({ length: n * o.geometry.attributes[a].itemSize }, (_, i) => { const t = o.geometry.attributes[a], s = t.itemSize; return t.getComponent(i / s | 0, i % s); }), o.geometry.attributes[a].itemSize) : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      g.setIndex(o.geometry.index ? [...o.geometry.index.array] : Array.from({ length: n }, (_, i) => i)); g.applyMatrix4(o.matrixWorld);
      groups.get(k).list.push(g); gone.push(o);
    });
    gone.forEach(o => o.removeFromParent());
    for (const { m, cast, list } of groups.values()) { const o = new THREE.Mesh(mergeGeometries(list), m); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; root.add(o); }
  }
}

/** Walking map: a grid with furniture blocked out, and shortest paths across it. */
export class Ground {
  constructor(x0, z0, x1, z1, step = .2) { Object.assign(this, { x0, z0, step, w: Math.ceil((x1 - x0) / step), h: Math.ceil((z1 - z0) / step) }); this.no = new Uint8Array(this.w * this.h); }
  rect(a, b, c, d, pad = .22) { for (let j = Math.max(0, Math.floor((b - pad - this.z0) / this.step)); j <= Math.min(this.h - 1, (d + pad - this.z0) / this.step); j++) for (let i = Math.max(0, Math.floor((a - pad - this.x0) / this.step)); i <= Math.min(this.w - 1, (c + pad - this.x0) / this.step); i++) this.no[j * this.w + i] = 1; }
  free(x, z) {
    const ci = Math.round((x - this.x0) / this.step), cj = Math.round((z - this.z0) / this.step); let best = -1, bd = 1e9;
    for (let r = 0; r < 14 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h || this.no[j * this.w + i]) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = j * this.w + i; }
    } return best;
  }
  at(k) { return [this.x0 + k % this.w * this.step, this.z0 + Math.floor(k / this.w) * this.step]; }
  clear(a, b) { const [x, z] = this.at(a), [u, v] = this.at(b), n = Math.ceil(Math.hypot(u - x, v - z) / this.step * 2); for (let i = 0; i <= n; i++) { const p = Math.round((x + (u - x) * i / n - this.x0) / this.step), q = Math.round((z + (v - z) * i / n - this.z0) / this.step); if (this.no[q * this.w + p]) return false; } return true; }
  path(from, to) {
    const s = this.free(...from), g = this.free(...to), { w, h } = this; if (s < 0 || g < 0) return null;
    const cost = new Float32Array(w * h).fill(1e9), prev = new Int32Array(w * h).fill(-1), open = [[0, s]], gx = g % w, gz = g / w | 0; cost[s] = 0;
    while (open.length) {
      const [, k] = open.pop(); if (k === g) break; const i = k % w, j = k / w | 0; if (prev[k] === -2) continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, b = j + dj, n = b * w + a; if (a < 0 || b < 0 || a >= w || b >= h || this.no[n] || this.no[j * w + a] || this.no[b * w + i]) continue;
        const c = cost[k] + Math.hypot(di, dj); if (c >= cost[n] - 1e-4) continue; cost[n] = c; prev[n] = k;
        const f = c + Math.hypot(a - gx, b - gz); let lo = 0, hi = open.length; while (lo < hi) { const m = lo + hi >> 1; open[m][0] > f ? lo = m + 1 : hi = m; } open.splice(lo, 0, [f, n]);
      }
    }
    if (cost[g] > 1e8) return null;
    const cells = [g]; while (cells[0] !== s) cells.unshift(prev[cells[0]]);
    const out = [cells[0]]; for (let i = 0; i < cells.length - 1;) { let j = cells.length - 1; while (j > i + 1 && !this.clear(cells[i], cells[j])) j--; out.push(cells[j]); i = j; }
    return [...out.map(k => this.at(k)), to];
  }
}
