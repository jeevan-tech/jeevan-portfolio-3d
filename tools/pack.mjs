// Squeezes the sculpted character for the web: drops unused parts, reorders, meshopt-encodes and gzips.
import { readFileSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { MeshoptEncoder as M, MeshoptSimplifier as D } from 'meshoptimizer'; await M.ready; await D.ready;
const KEEP = { jacket: 0.46, head: 0.6, hair: 0.45, trousers: 0.5, shirt: 0.45, tie: 0.6, shoe: 0.5, sole: 0.4, laces: 0.6, cuff: 0.6, handOpen: 1 }; let tris = 0;
const f = readFileSync('tools/jeevan.raw.bin'), hl = f.readUInt32LE(0), h = JSON.parse(f.subarray(4, 4 + hl)), base = 4 + hl; const out = []; let off = 0;
const push = (b) => { const r = [off, b.length], pad = (4 - (b.length % 4)) % 4; out.push(Buffer.from(b), Buffer.alloc(pad)); off += b.length + pad; return r; };
const ss = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
// cloth fixes that need no re-sculpt: the shirt and tie bend with the jacket, and the jacket skirt follows the thighs it covers
function skin(p, nv, map) {
  const si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), B = h.bones, at = (o, i, k) => f[base + o + i * 4 + k];
  for (let i = 0; i < p.nv; i++) { if (map[i] === 0xffffffff) continue; const q = base + p.pos + i * 8, v = [0, 1, 2].map((k) => p.min[k] + f.readUInt16LE(q + k * 2) / 65535 * p.size[k]); let w = {};
    if (p.si < 0) { const c = ss(1, 1.14, v[1]), s = ss(0.86, 1, v[1]) * (1 - c); w = { [B.chest]: c, [B.spine]: s, [B.hips]: 1 - c - s }; }
    else for (let k = 0; k < 4; k++) { const b = at(p.si, i, k); w[b] = (w[b] ?? 0) + at(p.sw, i, k) / 255; }
    if (p.name === 'jacket' && w[B.hips]) { const t = v[0] > 0 ? B.thighL : B.thighR, sum = w[B.hips] + (w[t] ?? 0), k = 0.94 * ss(0.9, 0.765, v[1]) * ss(-0.004, 0.045, Math.abs(v[0])); w[t] = sum * k; w[B.hips] = sum * (1 - k); }
    const l = Object.entries(w).filter((e) => e[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((a, e) => a + e[1], 0); let rest = 255; l.forEach((e, k) => { const u = k === l.length - 1 ? rest : Math.round(e[1] / sum * 255); si[map[i] * 4 + k] = +e[0]; sw[map[i] * 4 + k] = u; rest -= u; }); }
  return [si, sw].map((t) => push(M.encodeVertexBuffer(t, nv, 4)));
}
h.parts = h.parts.filter((p) => !/^hand[LR]$/.test(p.name)).map((p) => {
  const iw = p.u32 ? 4 : 2, raw = f.subarray(base + p.idx, base + p.idx + p.ni * iw); let idx = new Uint32Array(p.ni); for (let i = 0; i < p.ni; i++) idx[i] = p.u32 ? raw.readUInt32LE(i * 4) : raw.readUInt16LE(i * 2);
  { // thin out triangles that are smaller than a pixel on screen, guided by the shading normals
    const at = new Float32Array(p.nv * 3), no = new Float32Array(p.nv * 3), big = Math.max(...p.size); for (let i = 0; i < p.nv; i++) for (let k = 0; k < 3; k++) { at[i * 3 + k] = f.readUInt16LE(base + p.pos + i * 8 + k * 2) / 65535 * p.size[k]; no[i * 3 + k] = f.readInt8(base + p.nor + i * 4 + k) / 127; }
    idx = D.simplifyWithAttributes(idx, at, 3, no, 3, [0.4, 0.4, 0.4], null, Math.floor(p.ni / 3 * KEEP[p.name.replace(/[LR]$/, '')]) * 3, 0.0016 / big * 1, ['LockBorder'])[0]; p = { ...p, ni: idx.length }; tris += idx.length / 3;
  }
  const [map, nv] = M.reorderMesh(idx, true, false);
  const str = (o, size, fix) => { const t = new Uint8Array(nv * size); for (let i = 0; i < p.nv; i++) if (map[i] !== 0xffffffff) t.set(f.subarray(base + o + i * size, base + o + (i + 1) * size), map[i] * size); fix?.(t); return push(M.encodeVertexBuffer(t, nv, size)); };
  const o = { ...p, nv, pos: str(p.pos, 8, (t) => { const u = new Uint16Array(t.buffer); for (let i = 0; i < u.length; i++) u[i] = Math.round(u[i] / 65535 * 16383); }), nor: str(p.nor, 4), col: str(p.col, 4) };
  if (['jacket', 'shirt', 'tie'].includes(p.name)) { [o.si, o.sw] = skin(p, nv, map); delete o.bone; } else if (p.si >= 0) { o.si = str(p.si, 4); o.sw = str(p.sw, 4); } else { delete o.si; delete o.sw; }
  const ib = p.u32 ? idx : new Uint16Array(idx); o.idx = push(M.encodeIndexBuffer(new Uint8Array(ib.buffer), p.ni, iw)); return o;
});
const j = Buffer.from(JSON.stringify(h)), pad = Buffer.alloc((4 - (j.length % 4)) % 4, 32), l = Buffer.alloc(4); l.writeUInt32LE(j.length + pad.length);
const z = gzipSync(Buffer.concat([l, j, pad, ...out]), { level: 9 }); writeFileSync('public/models/jeevan.mz', z); console.log('packed', (f.length / 1024) | 0, '→', (z.length / 1024) | 0, 'KB', tris, 'triangles');
