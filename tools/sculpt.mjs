// Sculpts Jeevan's character from signed-distance fields (measured off the portrait renders)
// and writes tools/jeevan.raw.bin. 1 unit = 1000 px of the A-pose render, feet at y = 0.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { clamp, mix, ss, smin, smax, sphere, ellipsoid, cone, rbox, poly2, curve, rng, grad, mesh, simplify } from './sdf.mjs';

const px = (x, y) => [(x - 750) / 1000, (1905 - y) / 1000];
const P = (...a) => a.map(([x, y]) => px(x, y));

/* ───────── head ───────── */
const EYE = [0.0433, 1.5562, 0.0775], EYE_R = 0.0205;
function skull(x, y, z) {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y, z, 0, 1.582, -0.008, 0.0955, 0.11, 0.104);
  d = smin(d, ellipsoid(x, y, z, 0, 1.5, 0.01, 0.0905, 0.0825, 0.088), 0.03);
  d = smin(d, ellipsoid(ax, y, z, 0.049, 1.507, 0.058, 0.034, 0.03, 0.034), 0.03);   // cheeks
  d = smin(d, ellipsoid(x, y, z, 0, 1.4385, 0.068, 0.034, 0.02, 0.0265), 0.034);       // chin
  d = smax(d, (1.4185 + Math.max(0, 0.062 - z) * 0.46 + Math.max(0, 0.02 - z) * 0.35 - y) * 0.88, 0.016);   // underside of the jaw, rising to the ear
  d = smin(d, cone(x, y, z, [-0.045, 1.586, 0.077], [0.045, 1.586, 0.077], 0.016, 0.016), 0.03); // brow ridge
  return d;
}
function headSDF(x, y, z) {
  const ax = Math.abs(x);
  let d = skull(x, y, z);
  // eye sockets
  d = smax(d, -ellipsoid(ax, y, z, 0.044, 1.557, 0.1175, 0.027, 0.0145, 0.016), 0.022);
  // nose: slim bridge, rounded tip, broad wings
  d = smin(d, cone(x, y, z, [0, 1.562, 0.0885], [0, 1.53, 0.101], 0.0085, 0.0115), 0.024);
  d = smin(d, ellipsoid(x, y, z, 0, 1.5195, 0.1045, 0.0185, 0.0165, 0.0185), 0.016);
  d = smin(d, ellipsoid(ax, y, z, 0.0215, 1.5145, 0.0955, 0.0108, 0.0105, 0.0135), 0.008);
  d = smax(d, -ellipsoid(ax, y, z, 0.0112, 1.5035, 0.1075, 0.0062, 0.0036, 0.0062), 0.004);
  // lips: soft pillow either side of the crease
  const my = mouthY(x), zz = z - 0.0955 + x * x * 5.4;
  if (Math.abs(x) < 0.07) {
    const w = clamp(1 - (x / 0.041) ** 2);
    d = smin(d, Math.hypot((y - my - 0.0046) * 0.95, zz) - 0.0078 * Math.sqrt(w) + (1 - w) * 0.012, 0.01);
    d = smin(d, Math.hypot((y - my + 0.0068) * 0.9, zz - 0.0005) - 0.0098 * Math.sqrt(w) + (1 - w) * 0.014, 0.01);
  }
  // ears
  const ca = Math.cos(0.98), sa = Math.sin(0.98), ex = ax - 0.0965, ez = z + 0.004;
  const rx = ex * ca + ez * sa, rz = -ex * sa + ez * ca;
  let ear = ellipsoid(rx, y, rz, 0.004, 1.5225 + rz * 0.12, 0, 0.0115, 0.0345, 0.0255);
  ear = smax(ear, -ellipsoid(rx, y, rz, 0.0145, 1.527, 0.001, 0.0095, 0.0235, 0.0155), 0.007);
  ear = smin(ear, ellipsoid(rx, y, rz, 0.007, 1.526, 0.013, 0.007, 0.011, 0.006), 0.01);
  d = smin(d, ear, 0.014);
  // neck
  d = smin(d, cone(x, y, z, [0, 1.33, -0.02], [0, 1.47, -0.02], 0.0615, 0.057), 0.009);
  d = smin(d, ellipsoid(ax, y, z, 0.0432, 1.5555, 0.081, 0.0215, 0.0125, 0.0185), 0.008); // closed-form eyeball: the iris is painted
  return d;
}
function mouthY(x) { return 1.4795 + 4.2 * x * x - Math.exp(-((x / 0.012) ** 2)) * 0.0012; }
function surfZ(f, x, y, z0 = 0.2) { let z = z0; for (let i = 0; i < 160; i++) { const d = f(x, y, z); if (d < 1e-5) break; z -= Math.max(d * 0.7, 1e-5); } return z; }

/* ───────── hair: ~80 tapered curled locks over a close-cropped cap ───────── */
function hairSDF(x, y, z) {
  const ax = Math.abs(x);
  let cap = skull(x, y, z) - 0.011 * ss(1.5, 1.57, y) - 0.004;
  cap = smin(cap, ellipsoid(x, y, z, -0.001, 1.622, -0.005, 0.1075, 0.0925, 0.107), 0.014);
  const front = curve([[-0.12, 1.43], [-0.05, 1.468], [-0.004, 1.512], [0.012, 1.522], [0.028, 1.524], [0.045, 1.575], [0.07, 1.6], [0.1, 1.614], [0.14, 1.62]])(z);
  cap = smax(cap, front - y, 0.01);
  return smax(cap, -ellipsoid(ax, y, z, 0.112, 1.518, 0.0, 0.026, 0.036, 0.03), 0.005);
}

/* ───────── brows ───────── */
const browPts = [[0.0212, 1.5825, 0.0072], [0.033, 1.5848, 0.0078], [0.046, 1.586, 0.0076], [0.06, 1.5812, 0.0056], [0.0735, 1.5712, 0.0018]];
const browP = browPts.map(([x, y, r]) => [[x, y, surfZ(skull, x, y) + 0.0005], r]);
const browSDF = (x, y, z) => {
  const ax = Math.abs(x); let d = 1;
  for (let i = 0; i < browP.length - 1; i++) d = smin(d, cone(ax, y, z, browP[i][0], browP[i + 1][0], browP[i][1], browP[i + 1][1]), 0.004);
  d = smax(d, skull(x, y, z) - 0.0034, 0.003);
  return d;
};

/* ───────── torso ───────── */
const hw = curve([[0.7, 0.206], [0.8, 0.2], [0.9, 0.186], [1.0, 0.1755], [1.1, 0.181], [1.22, 0.194], [1.31, 0.199], [1.36, 0.172], [1.4, 0.108], [1.45, 0.076]]);
const hd = curve([[0.7, 0.13], [0.8, 0.129], [0.9, 0.12], [1.0, 0.113], [1.1, 0.119], [1.22, 0.126], [1.31, 0.112], [1.37, 0.09], [1.41, 0.078], [1.45, 0.07]]);
function torso(x, y, z, off = 0) {
  const a = hw(y), b = hd(y), n = 2.35;
  const k = Math.pow(Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(z + 0.006) / b, n), 1 / n);
  return (k - 1) * mix(b, a, clamp((Math.abs(x) / (Math.abs(x) + Math.abs(z) + 1e-6)))) * 0.92 - off;
}
export const J = { // joints (character's left = +x)
  hips: [0, 0.86, 0], spine: [0, 0.98, 0], chest: [0, 1.14, 0], neck: [0, 1.395, -0.012], head: [0, 1.455, -0.005],
  upperArm: [0.178, 1.325, -0.008], foreArm: [0.336, 1.098, -0.012], hand: [0.449, 0.912, 0.008],
  thigh: [0.09, 0.84, 0], shin: [0.114, 0.475, 0.004], foot: [0.129, 0.105, -0.006],
};
const W = (f) => (x, y, z) => f(Math.abs(x), y, z);
function folds(x, y, z, c, dir, amp, freq, rad) {
  const r2 = (x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2;
  return amp * Math.sin((x * dir[0] + y * dir[1] + z * dir[2]) * freq) * Math.exp(-r2 / (rad * rad));
}
const armLen = (a, b) => { const d = b.map((v, i) => v - a[i]); const l = Math.hypot(...d); return d.map((v) => v / l); };
const foreDir = armLen(J.foreArm, J.hand);
function arm(x, y, z) { // x >= 0
  let d = cone(x, y, z, [0.176, 1.318, -0.008], J.foreArm, 0.0655, 0.0555);
  d = smin(d, cone(x, y, z, J.foreArm, J.hand, 0.0545, 0.0445), 0.009);
  d += folds(x, y, z, J.foreArm, [0.5, 0.75, -0.55], 0.0024, 190, 0.05);
  d += folds(x, y, z, [0.24, 1.23, 0.03], [0.7, 0.55, 0.3], 0.0022, 140, 0.06);
  const cut = (x - J.hand[0]) * foreDir[0] + (y - J.hand[1]) * foreDir[1] + (z - J.hand[2]) * foreDir[2];
  return smax(d, cut - 0.002, 0.006);
}
const collarPoly = P([826, 452], [852, 474], [890, 541], [858, 536], [826, 534]);
const lapelPoly = P([826, 530], [858, 534], [866, 552], [897, 575], [876, 632], [838, 722], [797, 800], [757, 874], [744, 868], [800, 720]);
const vPoly = [[0, 1.47], [0.084, 1.47], [0.0785, 1.385], [0.066, 1.29], [0.045, 1.17], [0.02, 1.085], [0, 1.036]];
const hemR = curve([[0.6, 0.135], [0.72, 0.115], [0.745, 0.075], [0.79, 0.042], [0.85, 0.018], [0.92, 0.002], [0.93, -0.02]]);
function jacketSDF(X, y, z) {
  const x = Math.abs(X);
  let d = torso(x, y, z);
  d += folds(x, y, z, [0.1, 1.0, 0.11], [0.9, 0.5, 0], 0.0016, 110, 0.075);
  d = smin(d, cone(x, y, z, [0.085, 1.366, -0.01], [0.185, 1.334, -0.01], 0.044, 0.042), 0.03); // shoulder pad
  d = smin(d, arm(x, y, z), 0.026);
  const seam = (x - 0.199) * 0.93 + (y - 1.3) * -0.1 + (z + 0.008) * (z + 0.008) * 1.5;
  d += 0.0022 * Math.exp(-((seam / 0.0022) ** 2)) * ss(1.2, 1.25, y);
  if (z > -0.02) {
    d = smax(d, -Math.max(poly2(x, y, vPoly), 0.02 - z), 0.006);                 // V opening
    if (y < 0.95) d = smax(d, -Math.max(x - hemR(y), 0.0 - z), 0.008);            // cut-away fronts
    const t = torso(x, y, z);
    const lp = Math.max(poly2(x, y, lapelPoly), 0.012 - z);
    if (lp < 0.02) d = smin(d, smax(t - 0.0065, lp, 0.007), 0.005);
    if (y < 1.04 && y > 0.9) d = smax(d, -(Math.hypot(X - 0.004, 0) - 0.0011 + Math.max(0, -z)), 0.003);
  }
  const col = Math.max(poly2(x, y, collarPoly), -0.2);
  const top = 1.43 - Math.max(0, z - 0.012) * 0.75;
  d = smin(d, smax(smax(torso(x, y, z) - 0.0075, Math.max(col, 0.0 - z), 0.012), y - top, 0.012), 0.008);
  d = smax(d, y - 1.4 - ss(0.0, 0.04, z) * 0.012, 0.012);
  // collar roll round the back of the neck
  if (z < 0.05) d = smin(d, smax(Math.abs(Math.hypot(x, (z + 0.012) * 1.02) - 0.0795 - Math.max(0, 1.424 - y) * 0.5) - 0.0072, Math.max(1.355 - y, y - 1.428 + Math.max(0, z - 0.004) * 0.9), 0.007), 0.016);
  if (z < 0) { d += 0.0017 * Math.exp(-((x / 0.0016) ** 2)) * ss(1.36, 1.33, y); if (y < 0.875) d = smax(d, -(Math.abs(x) - 0.0016 + Math.max(0, z + 0.02)), 0.003); // centre seam and vent
  }
  // neck hole and hem
  d = smax(d, -Math.max(Math.hypot(x, z + 0.012) - 0.072, 1.385 - y), 0.006);
  return smax(d, 0.727 - y, 0.01);
}
const collarFlap = P([862, 420], [848, 470], [832, 506], [812, 572], [768, 532], [757, 520], [757, 420]);
function shirtSDF(X, y, z) {
  const x = Math.abs(X);
  let d = smax(torso(x, y, z, -0.0085), y - 1.4 + Math.max(0, z) * 0.62, 0.005);
  d = smax(d, 0.95 - y, 0.004);
  d = smax(d, x - 0.1, 0.004); d = smax(d, -0.05 - z, 0.01);
  const r = Math.hypot(x, (z + 0.016) * 0.98), band = 1.4415 - Math.max(0, z + 0.012) * 0.6 - Math.max(0, 0.03 - x) * 0.75 * ss(0, 0.03, z);
  d = smin(d, smax(Math.abs(r - 0.0645) - 0.0042, Math.max(1.355 - y, y - band), 0.004), 0.005);
  const fl = Math.max(poly2(x, y, collarFlap), (1.405 - y) - Math.max(0, z) * 8, y - band - 0.0025);
  if (fl < 0.03) {
    const s = mix(r - 0.0705, torso(x, y, z, 0.0065), ss(0.002, 0.042, band - y) * Math.max(ss(-0.02, 0.035, z), ss(1.408, 1.378, y)));
    d = smin(d, smax(Math.abs(s) * 0.8 - 0.0046, fl, 0.0045), 0.0015);
  }
  return d;
}
const knot = P([719, 529], [781, 529], [772, 560], [766, 577], [736, 577], [728, 560]);
const blade = P([737, 572], [765, 572], [776, 640], [784, 740], [790, 860], [716, 860], [720, 740], [729, 640]);
function tieSDF(x, y, z) {
  const t = torso(x, y, z, 0);
  const round = 1 - (x / 0.04) ** 2;
  let k = smax(Math.min(t - 0.0135, 1) - 0.004 * round, Math.max(poly2(x, y, knot), 0.02 - z), 0.009);
  let b = smax(t + 0.0035 - 0.0045 * round, Math.max(poly2(x, y, blade), 0.02 - z), 0.005);
  return smin(k, b, 0.003);
}

/* ───────── trousers, shoes, hands ───────── */
function leg(x, y, z) {
  let d = cone(x, y, z, [0.087, 0.85, 0], J.shin, 0.0915, 0.0705);
  d = smin(d, cone(x, y, z, J.shin, [0.129, 0.13, -0.004], 0.0705, 0.0585), 0.01);
  d += folds(x, y, z, [0.114, 0.47, 0.03], [0.35, 0.9, 0.2], 0.0012, 150, 0.06);
  d += folds(x, y, z, [0.128, 0.19, 0.03], [0.5, 0.85, 0.2], 0.0024, 165, 0.05);
  const cx = mix(0.129, 0.087, clamp((y - 0.13) / 0.72)); // pressed crease
  if (z > 0 && y < 0.8) d -= 0.0035 * Math.exp(-(((x - cx) / 0.007) ** 2));
  return d;
}
function trousersSDF(X, y, z) {
  const x = Math.abs(X);
  let d = leg(x, y, z);
  d = smin(d, ellipsoid(X, y, z, 0, 0.86, -0.004, 0.176, 0.1, 0.106), 0.05);
  d = smax(d, y - 0.915, 0.006);
  return smax(d, 0.118 - y + z * 0.12, 0.006);
}
const SH = [0.131, -0.004], SA = 0.24;
const shoeL = (x, z) => { const a = x - SH[0], b = z - SH[1], c = Math.cos(SA), s = Math.sin(SA); return [a * c - b * s, a * s + b * c]; };
function shoeSDF(X, y, z) {
  const [u, w] = shoeL(Math.abs(X), z);
  let d = cone(u, y * 1.12, w, [0, 0.052, -0.038], [0.002, 0.04, 0.094], 0.047, 0.0435);
  d = smin(d, cone(u, y, w, [0, 0.07, -0.03], [0, 0.135, -0.022], 0.0465, 0.041), 0.03);
  d = smin(d, ellipsoid(u, y, w, 0, 0.066, 0.035, 0.036, 0.036, 0.05), 0.03);
  d = smax(d, -(Math.abs(Math.hypot(w - 0.052 + u * u * 6, (y - 0.05) * 0.2)) - 0.0009), 0.002); // toe cap seam
  return smax(d, 0.016 - y, 0.004);
}
function soleSDF(X, y, z) {
  const [u, w] = shoeL(Math.abs(X), z);
  const r = cone(u, 0, w, [0, 0, -0.038], [0.002, 0, 0.096], 0.0505, 0.0475);
  let d = smax(r, Math.abs(y - 0.011) - 0.011, 0.005);
  return smax(d, -Math.max(Math.abs(w - 0.004) - 0.022, y - 0.008), 0.004);
}
function lacesSDF(X, y, z) {
  const [u, w] = shoeL(Math.abs(X), z); let d = 1;
  for (let i = 0; i < 4; i++) { const t = i / 3, yy = mix(0.1, 0.122, 1 - t) - 0.002 * i, ww = mix(0.014, 0.052, t); d = Math.min(d, cone(u, y + u * u * 9, w, [-0.017, yy - 0.001, ww], [0.017, yy - 0.001, ww - 0.003], 0.0026, 0.0026)); }
  return d;
}
// Hand in local space: wrist at origin, fingers toward -y, palm facing -x, thumb toward +z
function hand(curl, spread, thumbOut) {
  const fs = [[0.026, 0.066, .0112, 1], [0.009, 0.0725, .0115, .35], [-0.009, 0.069, .011, -.35], [-0.0255, 0.056, .0098, -1]];
  const segs = [];
  for (const [z, L, r, s] of fs) {
    let p = [0, -0.082, z], a = curl * 0.35; const sp = s * spread;
    const l = [0.44, 0.31, 0.25].map((k) => k * L * 1.06);
    for (let i = 0; i < 3; i++) {
      const q = [p[0] - Math.sin(a) * l[i], p[1] - Math.cos(a) * l[i] * Math.cos(sp), p[2] + Math.sin(sp) * l[i]];
      segs.push([p, q, r * (1 - i * 0.07), r * (1 - (i + 1) * 0.07)]); p = q; a += curl;
    }
  }
  const T = thumbOut, t0 = [-0.006, -0.022, 0.022], t1 = [-0.014 - T * .002, -0.05, 0.04 + T * 0.016], t2 = [-0.018, -0.077, 0.045 + T * 0.028], t3 = [-0.019, -0.096, 0.044 + T * 0.036];
  return (x, y, z) => {
    let d = rbox(x, y, z, 0, -0.052, 0, 0.0155, 0.036, 0.0355, 0.0155);
    d = smin(d, cone(x, y, z, [0, 0.02, 0], [0, -0.03, 0], 0.0285, 0.027), 0.03);
    let f = 1;
    for (const s of segs) f = Math.min(f, cone(x, y, z, ...s));
    d = smin(d, f, 0.012);
    let t = cone(x, y, z, t0, t1, 0.0165, 0.0135); t = smin(t, cone(x, y, z, t1, t2, 0.0135, 0.0118), 0.006); t = smin(t, cone(x, y, z, t2, t3, 0.0118, 0.0095), 0.004);
    return smin(d, t, 0.014);
  };
}
function cuffSDF(X, y, z) {
  const x = Math.abs(X), q = [x - J.hand[0], y - J.hand[1], z - J.hand[2]];
  const t = q[0] * foreDir[0] + q[1] * foreDir[1] + q[2] * foreDir[2];
  const r = Math.hypot(q[0] - t * foreDir[0], q[1] - t * foreDir[1], q[2] - t * foreDir[2]);
  return smax(smax(r - 0.0385, Math.abs(t - 0.0) - 0.015, 0.005), -Math.max(r - 0.031, 0.006 - t), 0.003);
}
const btn = (bx, by) => (x, y, z) => { const t = torso(x, y, z); const r = Math.hypot(x - bx, y - by); return smax(smax(Math.abs(t - 0.0025) - 0.0035, r - 0.0098, 0.002), -(Math.max(Math.hypot(r - 0.0, 0) - 0.0062, 0.0042 - t)), 0.0015); };

/* ───────── assemble ───────── */
const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, upperArmL: 5, foreArmL: 6, handL: 7, upperArmR: 8, foreArmR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, thighR: 14, shinR: 15, footR: 16 };
const proj = (p, a, b) => { const d = b.map((v, i) => v - a[i]); const l = Math.hypot(...d); return p.reduce((s, v, i) => s + ((v - a[i]) * d[i]) / l, 0); };
function skinJacket(X, y, z) {
  const x = Math.abs(X), L = X >= 0, p = [x, y, z];
  const a = clamp(0.5 + (torso(x, y, z) - arm(x, y, z)) / 0.075) * ss(-0.05, 0.045, proj(p, J.upperArm, J.foreArm));
  const f = ss(-0.045, 0.045, proj(p, J.foreArm, J.hand) ) * ss(-0.05, 0.02, proj(p, J.upperArm, J.foreArm) - 0.23);
  const th = ss(0.87, 0.735, y) * 0.55 * ss(0.0, 0.05, x) ;
  const c = ss(1.0, 1.14, y), s = ss(0.86, 1.0, y) * (1 - c), h = 1 - c - s;
  const t = 1 - a;
  return [[B.chest, c * t], [B.spine, s * t], [B.hips, h * t * (1 - th)], [L ? B.thighL : B.thighR, h * t * th], [L ? B.upperArmL : B.upperArmR, a * (1 - f)], [L ? B.foreArmL : B.foreArmR, a * f]];
}
function skinTrousers(X, y, z) {
  const x = Math.abs(X), L = X >= 0;
  const t = ss(0.9, 0.77, y) * ss(-0.005, 0.03, x) , k = ss(0.535, 0.415, y);
  return [[B.hips, 1 - t], [L ? B.thighL : B.thighR, t * (1 - k)], [L ? B.shinL : B.shinR, t * k]];
}
const skinC = (x, y, z) => { // face tint: lips, warm cheeks, nose and ears
  const ax = Math.abs(x); let c = [1, 1, 1]; const tint = (t, k) => (c = c.map((v, i) => v * mix(1, t[i], clamp(k))));
  const my = mouthY(x), w = clamp(1 - (ax / 0.0465) ** 2);
  if (z > 0.05) {
    tint([1.06, 0.8, 0.8], ss(-0.0145, -0.0115, y - my) * ss(0.0015, -0.0005, y - my) * Math.sqrt(w));
    tint([0.82, 0.62, 0.6], ss(0.0085, 0.006, y - my) * ss(-0.0005, 0.001, y - my) * Math.sqrt(w) * 0.9);
    tint([1.05, 0.86, 0.8], 0.75 * Math.exp(-((ax - 0.062) ** 2 + (y - 1.508) ** 2) / 0.0007));
    tint([1.03, 0.88, 0.83], 0.6 * Math.exp(-(x * x + (y - 1.516) ** 2) / 0.00035));
  }
  tint([1.04, 0.84, 0.78], 0.6 * ss(0.098, 0.115, ax) * ss(1.48, 1.5, y));
  return c;
};
const full = (f) => f;
const box = (x0, y0, z0, x1, y1, z1) => [[x0, y0, z0], [x1, y1, z1]];
const parts = [
  { n: 'head', f: headSDF, b: box(-.14, 1.32, -.13, .14, 1.71, .16), h: .0026, tri: 26000, err: .0006, bone: 'head', col: skinC },
  { n: 'hair', f: hairSDF, b: box(-.165, 1.42, -.17, .165, 1.78, .18), h: .003, tri: 14000, err: .0006, bone: 'head' },
  { n: 'jacket', f: jacketSDF, b: box(-.52, .71, -.17, .52, 1.46, .17), h: .0037, tri: 52000, err: .0005, skin: skinJacket },
  { n: 'shirt', f: shirtSDF, b: box(-.11, .94, -.11, .11, 1.46, .16), h: .0022, tri: 20000, err: .0004, bone: 'chest', uv: 1 },
  { n: 'tie', f: tieSDF, b: box(-.05, 1.04, .02, .05, 1.39, .17), h: .0025, tri: 5000, err: .001, bone: 'chest', uv: 1 },
  { n: 'trousers', f: trousersSDF, b: box(-.21, .09, -.13, .21, .93, .13), h: .005, tri: 18000, err: .0008, skin: skinTrousers },
  ...['L', 'R'].flatMap((s) => {
    const side = s === 'L' ? 1 : -1, bx = (f) => (x, y, z) => f(x * side, y, z);
    const cut = (f) => (x, y, z) => Math.max(f(x, y, z), -x * side);
    const r = (a, b) => (side > 0 ? [a, b] : [-b, -a]);
    const [c0, c1] = r(.38, .52), [f0, f1] = r(.05, .26);
    const hb = side > 0 ? box(-.1, -.2, -.07, .06, .06, .12) : box(-.06, -.2, -.07, .1, .06, .12);
    return [
      { n: 'cuff' + s, f: cut(cuffSDF), b: box(c0, .84, -.06, c1, .98, .08), h: .0028, tri: 3000, err: .002, bone: 'foreArm' + s },
      { n: 'shoe' + s, f: cut(shoeSDF), b: box(f0, 0, -.12, f1, .16, .18), h: .0034, tri: 6000, err: .001, bone: 'foot' + s },
      { n: 'sole' + s, f: cut(soleSDF), b: box(f0, -.01, -.12, f1, .04, .18), h: .0034, tri: 2500, err: .002, bone: 'foot' + s },
      { n: 'laces' + s, f: cut(lacesSDF), b: box(f0, .06, -.04, f1, .15, .1), h: .0018, tri: 2200, err: .002, bone: 'foot' + s },
      { n: 'hand' + s, f: bx(hand(0.42, 0.03, 0.1)), b: hb, h: .0028, tri: 7000, err: .001, bone: 'hand' + s, local: 1 },
      { n: 'handOpen' + s, f: bx(hand(0.07, 0.17, 1)), b: hb, h: .0028, tri: 7000, err: .001, bone: 'hand' + s, local: 1 },
    ];
  }),
];

// union field for ambient occlusion, cached on a coarse grid
const AO = { min: [-.56, -.05, -.22], h: .0085 }; AO.n = [.56 * 2, 1.9, .44].map((v) => Math.ceil(v / AO.h));
const uni = (x, y, z) => Math.min(y > 1.3 ? Math.min(headSDF(x, y, z), y > 1.4 ? hairSDF(x, y, z) : 1) : 1, y > .65 && y < 1.5 ? jacketSDF(x, y, z) : 1, y < 1 ? trousersSDF(x, y, z) : 1, y < .22 ? Math.min(shoeSDF(x, y, z), soleSDF(x, y, z)) : 1, y > .9 && y < 1.5 ? Math.min(shirtSDF(x, y, z), tieSDF(x, y, z)) : 1, y + 0.0);
const ag = new Float32Array(isMainThread ? new SharedArrayBuffer(4 * AO.n[0] * AO.n[1] * AO.n[2]) : workerData);
if (isMainThread) for (let k = 0, i = 0; k < AO.n[2]; k++) for (let j = 0; j < AO.n[1]; j++) for (let l = 0; l < AO.n[0]; l++, i++) ag[i] = uni(AO.min[0] + l * AO.h, AO.min[1] + j * AO.h, AO.min[2] + k * AO.h);
function aoF(x, y, z) {
  const a = clamp((x - AO.min[0]) / AO.h, 0, AO.n[0] - 1.001), b = clamp((y - AO.min[1]) / AO.h, 0, AO.n[1] - 1.001), c = clamp((z - AO.min[2]) / AO.h, 0, AO.n[2] - 1.001);
  const i = a | 0, j = b | 0, k = c | 0, u = a - i, v = b - j, w = c - k, g = (q, r, s) => ag[i + q + AO.n[0] * (j + r + AO.n[1] * (k + s))];
  return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w);
}
const dirs = []; for (let i = 0; i < 40; i++) { const y = 1 - (2 * (i + .5)) / 40, r = Math.sqrt(1 - y * y), t = i * 2.39996; dirs.push([Math.cos(t) * r, y, Math.sin(t) * r]); }
function occlusion(p, n) {
  let occ = 0, tot = 0;
  for (const d of dirs) {
    const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (c < 0.08) continue;
    let t = 0.016, vis = 1;
    for (let s = 0; s < 8 && t < 0.2; s++) { const q = aoF(p[0] + n[0] * .005 + d[0] * t, p[1] + n[1] * .005 + d[1] * t, p[2] + n[2] * .005 + d[2] * t); vis = Math.min(vis, clamp(0.35 + (q * 5) / t)); if (q < 0.0005) { vis = clamp(0.12 + (t / 0.2) * 0.5); break; } t += Math.max(q, .012); }
    occ += vis * c; tot += c;
  }
  return occ / tot;
}

const wantAO = !process.argv.includes("--fast");
async function build(p) {
  const t0 = Date.now();
  let m = mesh(p.f, p.b[0], p.b[1], p.h); const raw = m.idx.length / 3;
  m = await simplify(m, p.tri, p.err);
  const nv = m.pos.length / 3;
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], m.pos[i * 3 + k]); max[k] = Math.max(max[k], m.pos[i * 3 + k]); }
  const size = max.map((v, i) => v - min[i]);
  const pos = new Uint16Array(nv * 4), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), si = p.skin && new Uint8Array(nv * 4), sw = p.skin && new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    const v = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = grad(p.f, ...v, 0.0009);
    for (let k = 0; k < 3; k++) { pos[i * 4 + k] = Math.round(((v[k] - min[k]) / size[k]) * 65535); nor[i * 4 + k] = Math.round(n[k] * 127); }
    const ao = wantAO && !p.local ? occlusion(v, n) : 1, c = p.col ? p.col(...v) : [1, 1, 1];
    for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(clamp(c[k] / 1.1) * 255); col[i * 4 + 3] = Math.round(clamp(ao) * 255);
    if (p.skin) {
      const w = p.skin(...v).filter((q) => q[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, q) => a + q[1], 0); let rest = 255;
      w.forEach((q, k) => { si[i * 4 + k] = q[0]; const u = k === w.length - 1 ? rest : Math.round((q[1] / s) * 255); sw[i * 4 + k] = u; rest -= u; });
    }
  }
  const small = nv < 65536, idx = small ? new Uint16Array(m.idx) : m.idx;
  return { name: p.n, bone: p.bone, local: !!p.local, nv, ni: idx.length, u32: !small, min, size, pos, nor, col, si, sw, idx, log: `${p.n.padEnd(10)} ${raw} → ${idx.length / 3} tris, ${nv} verts, ${Date.now() - t0} ms` };
}
if (!isMainThread) {
  parentPort.on('message', async (i) => parentPort.postMessage({ i, r: await build(parts[i]) }));
} else {
  const CACHE = 'node_modules/.cache/sculpt.bin', only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  const old = only && existsSync(CACHE) ? deserialize(readFileSync(CACHE)) : [];
  const out = parts.map((p, i) => (old[i]?.name === p.n && !only.includes(p.n) ? old[i] : undefined));
  const queue = parts.map((p, i) => i).filter((i) => !out[i]).sort((a, b) => cost(parts[b]) - cost(parts[a]));
  function cost(p) { return p.n === 'hair' ? 1e9 : p.n === 'head' ? 1e8 : p.n === 'jacket' ? 1e7 : p.tri; }
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: ag.buffer });
    const next = () => (queue.length ? w.postMessage(queue.shift()) : w.terminate().then(done));
    w.on('message', ({ i, r }) => { out[i] = r; console.log(r.log); next(); }); w.on('error', fail); next();
  })));
  mkdirSync('node_modules/.cache', { recursive: true }); writeFileSync(CACHE, serialize(out));
  const chunks = [], header = { joints: J, bones: B, eye: [...EYE, EYE_R], parts: [] }; let off = 0;
  const push = (ta) => { if (!ta) return -1; const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4, o = off; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };
  for (const { log, ...r } of out) header.parts.push({ ...r, pos: push(r.pos), nor: push(r.nor), col: push(r.col), si: push(r.si), sw: push(r.sw), idx: push(r.idx) });
const hj = Buffer.from(JSON.stringify(header)), pad = Buffer.alloc((4 - (hj.length % 4)) % 4, 32);
const len = Buffer.alloc(4); len.writeUInt32LE(hj.length + pad.length);

writeFileSync('tools/jeevan.raw.bin', Buffer.concat([len, hj, pad, ...chunks]));
console.log('total', ((off + hj.length) / 1024).toFixed(0), 'KB');
}
