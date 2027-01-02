// Used by share.py: simplifies each furniture .glb ahead of time (same limits as Kit.slim) and drops unused vertices.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as Simple } from 'three/addons/libs/meshopt_simplifier.module.js';
await Simple.ready; const dir = process.argv[2], T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
for (const f of readdirSync(dir)) {
  const b = readFileSync(`${dir}/${f}`), jl = b.readUInt32LE(12), d = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl), parts = [], views = []; let at = 0;
  const add = (data, extra = {}) => { const x = Buffer.from(data.buffer, data.byteOffset, data.byteLength); views.push({ buffer: 0, byteOffset: at, byteLength: x.length, ...extra }); const pad = Buffer.alloc(-x.length & 3); parts.push(x, pad); at += x.length + pad.length; return views.length - 1; };
  const read = i => { const a = d.accessors[i], v = d.bufferViews[a.bufferView], A = T[a.componentType], n = N[a.type], size = A.BYTES_PER_ELEMENT * n, step = v.byteStride ?? size, out = Buffer.alloc(a.count * size);
    for (let k = 0; k < a.count; k++) bin.copy(out, k * size, v.byteOffset + (a.byteOffset ?? 0) + k * step, v.byteOffset + (a.byteOffset ?? 0) + k * step + size); return new A(out.buffer.slice(out.byteOffset, out.byteOffset + out.length)); };
  const acc = []; let before = 0, after = 0;
  for (const m of d.meshes) for (const p of m.primitives) {
    let index = Uint32Array.from(read(p.indices)); const n = index.length; before += n / 3;
    if (n >= 1800 && f !== 'projector_screen.glb') { const leafy = /pachira/.test(f); [index] = Simple.simplify(index, read(p.attributes.POSITION), 3, Math.floor(Math.max(n * (leafy ? .45 : .2), 1500) / 3) * 3, leafy ? .02 : .012); }
    after += index.length / 3; const map = new Map(), idx = Uint32Array.from(index, i => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }), keep = [...map.keys()];
    for (const k of Object.keys(p.attributes)) {
      if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(k)) { delete p.attributes[k]; continue; }
      const a = d.accessors[p.attributes[k]], src = read(p.attributes[k]), s = N[a.type], out = new src.constructor(keep.length * s); keep.forEach((i, j) => { for (let c = 0; c < s; c++) out[j * s + c] = src[i * s + c]; });
      const o = { ...a, bufferView: add(out, { target: 34962 }), byteOffset: 0, count: keep.length }; if (k === 'POSITION') { o.min = [1e9, 1e9, 1e9]; o.max = [-1e9, -1e9, -1e9]; out.forEach((v, i) => { o.min[i % 3] = Math.min(o.min[i % 3], v); o.max[i % 3] = Math.max(o.max[i % 3], v); }); }
      acc.push(o); p.attributes[k] = acc.length - 1;
    }
    acc.push({ bufferView: add(keep.length < 65536 ? Uint16Array.from(idx) : idx, { target: 34963 }), componentType: keep.length < 65536 ? 5123 : 5125, count: idx.length, type: 'SCALAR' }); p.indices = acc.length - 1;
  }
  for (const i of d.images ?? []) { const v = d.bufferViews[i.bufferView]; i.bufferView = add(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)); }
  delete d.animations; d.accessors = acc; d.bufferViews = views; d.buffers = [{ byteLength: at }]; let j = Buffer.from(JSON.stringify(d)); j = Buffer.concat([j, Buffer.alloc(-j.length & 3, 32)]);
  const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + at, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16); h2.writeUInt32LE(at); h2.write('BIN\0', 4);
  writeFileSync(`${dir}/${f}`, Buffer.concat([h, j, h2, ...parts]));
}
