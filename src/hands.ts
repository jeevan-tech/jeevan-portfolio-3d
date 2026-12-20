import * as THREE from 'three';
/** A 15-joint skeleton for the sculpted hand. The numbers mirror hand(0.07, 0.17, 1) in tools/sculpt.mjs. */
const REST = 0.07, SPREAD = 0.17, LEN = [0.44, 0.31, 0.25];
const SIDE = [1, 0.35, -0.35, -1], FING = [[0.026, 0.066, 0.0112], [0.009, 0.0725, 0.0115], [-0.009, 0.069, 0.011], [-0.0255, 0.056, 0.0098]];
type P = [number, number, number];
const CHAIN: P[][] = FING.map(([z, L], f) => { let p: P = [0, -0.082, z], a = REST * 0.35; const out = [p], sp = SIDE[f] * SPREAD; for (const k of LEN) { const l = k * L * 1.06; p = [p[0] - Math.sin(a) * l, p[1] - Math.cos(a) * l * Math.cos(sp), p[2] + Math.sin(sp) * l]; out.push(p); a += REST; } return out; });
const THUMB: P[] = [[-0.006, -0.022, 0.022], [-0.016, -0.05, 0.056], [-0.018, -0.077, 0.073], [-0.019, -0.096, 0.08]];
const ss = (a: number, b: number, v: number) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
const seg = (p: P, a: P, b: P) => { const d = b.map((v, i) => v - a[i]), l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = Math.min(1, Math.max(0, p.reduce((s, v, i) => s + (v - a[i]) * d[i], 0) / l2)); return { t: t * Math.sqrt(l2), d: Math.hypot(...p.map((v, i) => v - a[i] - d[i] * t)) }; };
const along = (p: P, a: P, b: P) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); return p.reduce((s, v, i) => s + (v - a[i]) * d[i], 0) / l; };

/** Paints joint weights and nails onto one hand; `side` is +1 for his left. */
export function rigHand(g: THREE.BufferGeometry, side: number) {
  const pos = g.attributes.position, col = g.attributes.color, n = pos.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p: P = [pos.getX(i) * side, pos.getY(i), pos.getZ(i)]; let best = 9, f = 0;
    CHAIN.forEach((c, k) => { for (let j = 0; j < 3; j++) { const q = seg(p, c[j], c[j + 1]).d - FING[k][2]; if (q < best) { best = q; f = k; } } });
    let th = 9; for (let j = 0; j < 3; j++) th = Math.min(th, seg(p, THUMB[j], THUMB[j + 1]).d - 0.0135);
    if (th < best && p[1] > -0.12 && p[2] > 0.016) {
      const a = along(p, THUMB[0], THUMB[1]), w1 = ss(0.006, 0.036, a) * (1 - ss(0.002, 0.012, th)), w2 = ss(-0.007, 0.007, along(p, THUMB[2], THUMB[3]));
      si.set([0, 13, 14, 0], i * 4); sw.set([1 - w1, w1 * (1 - w2), w1 * w2, 0], i * 4);
    } else {
      const c = CHAIN[f], b0 = ss(-0.013, 0.009, along(p, c[0], c[1])), b1 = ss(-0.0065, 0.0065, along(p, c[1], c[2])), b2 = ss(-0.0055, 0.0055, along(p, c[2], c[3])), k = 1 + f * 3;
      si.set([0, k, k + 1, k + 2], i * 4); sw.set([1 - b0, b0 * (1 - b1), b0 * b1 * (1 - b2), b0 * b1 * b2], i * 4);
      const tip = along(p, c[2], c[3]), l = FING[f][1] * 1.06 * LEN[2], back = p[0] - c[3][0];
      const nail = ss(l - 0.0065, l - 0.0045, tip) * ss(0.0035, 0.0055, back) * ss(l + FING[f][2] + 0.0005, l + FING[f][2] - 0.003, tip) * (1 - ss(0.005, 0.0068, Math.abs(p[2] - c[3][2])));
      if (nail > 0) col.setXYZ(i, Math.min(1, col.getX(i) * (1 + nail * 0.1)), col.getY(i) * (1 + nail * 0.2), Math.min(1, col.getZ(i) * (1 + nail * 0.3)));
    }
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
}
export function FINGER_BONES(side: number) {
  const palm = new THREE.Bone(), out = [palm], at = (b: THREE.Bone, p: P, q: P) => b.position.set((p[0] - q[0]) * side, p[1] - q[1], p[2] - q[2]);
  for (const c of CHAIN) { let up = palm, from: P = [0, 0, 0]; for (let j = 0; j < 3; j++) { const b = new THREE.Bone(); at(b, c[j], from); up.add(b); out.push(b); up = b; from = c[j]; } }
  const a = new THREE.Bone(), b = new THREE.Bone(); at(a, THUMB[0], [0, 0, 0]); at(b, THUMB[2], THUMB[0]); palm.add(a); a.add(b); out.push(a, b); return out;
}
export function poseFingers(b: THREE.Bone[], side: number, v: number[]) {
  for (let f = 0; f < 4; f++) { const c = v[f] - REST, k = 1 + f * 3; b[k].rotation.set(SIDE[f] * SPREAD * (1 - v[5]), 0, -side * c * 0.5); b[k + 1].rotation.z = -side * c; b[k + 2].rotation.z = -side * c * 0.8; }
  b[13].rotation.set(0.42 * v[4], 0, -side * 0.16 * v[4]); b[14].rotation.set(0.1 * v[4], 0, -side * 0.3 * v[4]);
}
