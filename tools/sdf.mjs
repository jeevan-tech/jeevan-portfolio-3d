// Tiny SDF toolkit: primitives, surface-nets mesher, simplifier, AO.
import { MeshoptSimplifier } from 'meshoptimizer';

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

export const sphere = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
export function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = Math.hypot(px / rx, py / ry, pz / rz);
  const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
// capsule with linearly varying radius
export function cone(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - mix(ra, rb, h);
}
export function rbox(x, y, z, cx, cy, cz, hx, hy, hz, r) {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
export function poly2(x, y, v) {
  let d = Infinity, s = 1;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = x - v[i][0], wy = y - v[i][1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
    const bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c1 = y >= v[i][1], c2 = y < v[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
export function curve(pts) { // monotone-ish piecewise smooth lookup [[x,y],...]
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const m0 = i > 1 ? (y1 - pts[i - 2][1]) / (x1 - pts[i - 2][0]) : (y1 - y0) / (x1 - x0);
      const m1 = i < pts.length - 1 ? (pts[i + 1][1] - y0) / (pts[i + 1][0] - x0) : (y1 - y0) / (x1 - x0);
      const h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
    }
    return pts[pts.length - 1][1];
  };
}
export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function grad(f, x, y, z, e = 0.0006) {
  const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l, l / (2 * e)];
}

/** Naive surface nets over [min,max] with cell size h. */
export function mesh(f, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const g = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let l = 0; l < nx; l++, i++)
    g[i] = f(min[0] + l * h, min[1] + j * h, min[2] + k * h);
  const id = (a, b, c) => a + nx * (b + ny * c);
  const vmap = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
    let m = 0;
    for (let q = 0; q < 8; q++) { v[q] = g[id(a + (q & 1), b + ((q >> 1) & 1), c + (q >> 2))]; if (v[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [p, q] of E) {
      if ((v[p] < 0) === (v[q] < 0)) continue;
      const t = v[p] / (v[p] - v[q]);
      sx += mix(p & 1, q & 1, t); sy += mix((p >> 1) & 1, (q >> 1) & 1, t); sz += mix(p >> 2, q >> 2, t); n++;
    }
    vmap[id(a, b, c)] = pos.length / 3;
    pos.push(min[0] + (a + sx / n) * h, min[1] + (b + sy / n) * h, min[2] + (c + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
    const s = g[id(a, b, c)] < 0;
    if (s !== g[id(a + 1, b, c)] < 0) quad(vmap[id(a, b - 1, c - 1)], vmap[id(a, b, c - 1)], vmap[id(a, b, c)], vmap[id(a, b - 1, c)], !s);
    if (s !== g[id(a, b + 1, c)] < 0) quad(vmap[id(a - 1, b, c - 1)], vmap[id(a - 1, b, c)], vmap[id(a, b, c)], vmap[id(a, b, c - 1)], !s);
    if (s !== g[id(a, b, c + 1)] < 0) quad(vmap[id(a - 1, b - 1, c)], vmap[id(a, b - 1, c)], vmap[id(a, b, c)], vmap[id(a - 1, b, c)], !s);
  }
  // pull vertices onto the true surface
  for (let i = 0; i < pos.length; i += 3) for (let it = 0; it < 2; it++) {
    const d = f(pos[i], pos[i + 1], pos[i + 2]); const n = grad(f, pos[i], pos[i + 1], pos[i + 2]);
    const s = clamp(d / Math.max(n[3], 0.5), -h * 0.5, h * 0.5);
    pos[i] -= n[0] * s; pos[i + 1] -= n[1] * s; pos[i + 2] -= n[2] * s;
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

export async function simplify(m, target, err = 0.002) {
  await MeshoptSimplifier.ready;
  const n = Math.min(m.idx.length, target * 3);
  const [out] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, n, err, []);
  const map = new Int32Array(m.pos.length / 3).fill(-1), pos = [];
  const idx = new Uint32Array(out.length);
  for (let i = 0; i < out.length; i++) {
    const v = out[i];
    if (map[v] < 0) { map[v] = pos.length / 3; pos.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); }
    idx[i] = map[v];
  }
  return { pos: new Float32Array(pos), idx };
}
