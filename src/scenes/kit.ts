import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Character, Pose } from '../character';

export interface Stage { el: HTMLElement; scene: THREE.Scene; camera: THREE.PerspectiveCamera; update(t: number, dt: number, p: number): void; resize(aspect: number): void; dim?: number }
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const mat = (color: string, roughness = 0.75, x: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...x });
export function add(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; p.add(o); return o;
}
export const box = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a: number, b: number, h: number, n = 40) => new THREE.CylinderGeometry(a, b, h, n);
export function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, c: x, redraw(f: (c: CanvasRenderingContext2D) => void) { f(x); t.needsUpdate = true; } };
}
export function sun(color: string, power: number, at: THREE.Vector3Tuple, look: THREE.Vector3Tuple, half: number, size = 1024) {
  const l = new THREE.DirectionalLight(color, power); l.position.set(...at); l.target.position.set(...look); l.castShadow = true; l.shadow.mapSize.set(size, size);
  Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 14 }); l.shadow.normalBias = 0.006; l.shadow.bias = -0.0004; l.shadow.radius = 4; return l;
}
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** A critically-ish damped spring: gives movement weight, a little overshoot, and a soft landing. */
export class Spring { v = 0; constructor(public x = 0, private f = 2, private z = 0.7) {} to(t: number, dt: number) { const w = this.f * Math.PI * 2, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (w * w * (t - this.x) - 2 * this.z * w * this.v) * h; this.x += this.v * h; } return this.x; } }
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };
export const hyd = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date()).map((q) => [q.type, +q.value])); return { h: p.hour % 24, m: p.minute, s: p.second }; };

export const SIT: Pose = { hipsY: -0.33, legL: [0.2, -0.12, 1], legR: [-0.2, -0.12, 1], shinL: [0.04, -1, -0.1], shinR: [-0.04, -1, -0.1], armL: [0.34, -1, 0.42], armR: [-0.34, -1, 0.42], foreL: [-0.42, 0.02, 1], foreR: [0.42, 0.02, 1] };
export const STAND: Pose = { armL: [0.16, -1, 0.0], armR: [-0.16, -1, 0.0], foreL: [0.05, -1, 0.2], foreR: [-0.05, -1, 0.2] };
/** A friendly wave: elbow planted, forearm swinging side to side, wrist trailing a beat behind, palm square to the viewer. `yaw` is how far the body is turned from them. */
export const wavePose = (t: number, yaw = 0): Pose => {
  const w = t * 7.6, s = Math.sin(w) + Math.sin(w * 3) * 0.06, lag = Math.sin(w - 0.85), c = Math.cos(yaw), n = Math.sin(yaw);
  const turn = (x: number, y: number, z: number): V3 => [x * c - z * n, y, x * n + z * c], f = turn(-0.1 + lag * 0.46, 1, 0.06), p = turn(0.04, -0.05, 1);
  return { armR: turn(-0.8, -0.42 + s * 0.02, 0.34), foreR: turn(-0.2 + s * 0.3, 1, 0.2), gripR: [...f, ...p, 1], fingR: [0.08 + lag * 0.05, 0.06 + lag * 0.06, 0.08 + lag * 0.07, 0.12 + lag * 0.08, 0.05, -0.05] };
};
type V3 = [number, number, number];
/** One stride cycle with planted feet. `ph` in cycles, `S` half the stance travel, `heading` the direction of travel relative to the body. */
export function walkPose(c: Character, ph: number, S: number, heading: number, look: number): Pose {
  const duty = 0.6, T = Math.PI * 2, hx = Math.sin(heading), hz = Math.cos(heading), k = S / 0.3, fwd = Math.cos(ph * T);
  const p: Pose = { hipsY: -0.026 - 0.012 * k * Math.cos(ph * T * 2), hipsX: Math.sin(ph * T) * 0.014, hipsRot: [0.035 * k, -0.13 * fwd * k, -0.035 * Math.sin(ph * T)], spine: [0.01, 0.06 * fwd * k, 0.02 * Math.sin(ph * T)], chest: [0, 0.2 * fwd * k + look * 0.12, 0.012 * Math.sin(ph * T)], neck: [0, look * 0.38, 0], head: [-0.015 + 0.012 * Math.cos(ph * T * 2 + 0.6), look * 0.5 - 0.08 * fwd * k, 0] };
  for (const s of ['L', 'R'] as const) {
    const x = s === 'L' ? 1 : -1; let u = (ph + (s === 'L' ? 0 : 0.5)) % 1; if (u < 0) u += 1;
    const strike = -0.26 * k, off = 0.78 * Math.min(1, k); let z: number, pitch: number, lift = 0;
    if (u < duty) { const q = u / duty; z = S * (1 - 2 * q); pitch = q < 0.16 ? strike * (1 - smooth(q / 0.16)) : off * Math.pow(clamp((q - 0.58) / 0.42), 1.7); }
    else { const q = (u - duty) / (1 - duty); z = S * (2 * (q - Math.sin(q * T) / T * 0.75) - 1); pitch = off + (strike - off) * smooth(q * 1.25); lift = Math.sin(Math.PI * Math.pow(q, 0.85)) * 0.045 * k; }
    // the foot rolls over the heel on landing and the ball on leaving
    const py = -0.09, pz = pitch < 0 ? -0.055 : 0.1, cs = Math.cos(pitch), sn = Math.sin(pitch), ay = 0.105 + py - (py * cs - pz * sn), az = pz - (py * sn + pz * cs);
    const at = z + az; [p[`leg${s}`], p[`shin${s}`]] = c.reach(p, 'leg', s, [x * 0.085 * hz + hx * at + (p.hipsX ?? 0) * 0.3, ay + lift, hz * at - x * 0.085 * hx - 0.004], [0.12 * x, 0, 1]);
    p[`foot${s}`] = [pitch, heading * 0.35, 0];
    const a = -Math.cos((ph + (s === 'L' ? 0 : 0.5)) * T - 0.18) * 0.46 * Math.min(1.25, k), fl = 0.24 + Math.max(0, a) * 0.62; // arms oppose the legs, elbows folding on the way forward
    p[`arm${s}`] = [0.2 * x, -1, a - 0.02]; p[`fore${s}`] = [(0.1 - Math.max(0, a) * 0.3) * x, -1, a + fl];
  }
  return p;
}

const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
/** Plaster laid on with a wide flat brush. */
export const plaster = (dark = '120,105,90') => { const r = rng(77); const p = picture(1024, 1024, (c) => {
  c.fillStyle = '#eeeeee'; c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 420; i++) { const x = r() * 1024, y = r() * 1024, a = -0.5 + r() * 1 + (r() > 0.5 ? Math.PI / 2 : 0), L = 90 + r() * 190, w = 34 + r() * 46, up = r() > 0.5;
    c.save(); c.translate(x, y); c.rotate(a); for (let k = 0; k < 22; k++) { const o = (k / 22 - 0.5) * w; c.strokeStyle = `rgba(${up ? '255,255,255' : dark},${0.012 + r() * 0.04})`; c.lineWidth = 0.8 + r() * 2.4; c.beginPath(); c.moveTo(-L / 2 + r() * 22, o); c.quadraticCurveTo(0, o + 10 * Math.sin(a), L / 2 - r() * 30, o + r() * 3); c.stroke(); } c.restore(); }
}); p.t.wrapS = p.t.wrapT = THREE.RepeatWrapping; return p.t; };
/** Straight-grained timber with a few drifting figures. */
export const timber = (seed: number, base: string, dark: string, light: string) => { const r = rng(seed); const p = picture(1024, 512, (c) => {
  c.fillStyle = base; c.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) { const y = r() * 512, w = r() * 2.6 + 0.4, d = r() > 0.42; c.strokeStyle = d ? dark : light; c.globalAlpha = 0.05 + r() * 0.16; c.lineWidth = w; c.beginPath(); for (let x = 0; x <= 1024; x += 32) { const bend = Math.sin(x * 0.004 + seed) * 9 + Math.exp(-(((x - 640) / 120) ** 2)) * 34 * Math.sign(y - 250) * Math.exp(-(((y - 250) / 130) ** 2)); c.lineTo(x, y + bend + Math.sin(x * 0.011 + i) * 2); } c.stroke(); }
  c.globalAlpha = 0.16; c.strokeStyle = dark; for (let i = 0; i < 700; i++) { const x = r() * 1024, y = r() * 512; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + r() * 34, y); c.stroke(); } c.globalAlpha = 1;
}); p.t.wrapS = p.t.wrapT = THREE.RepeatWrapping; return p.t; };
/** Soft contact shadow, so things sit on surfaces instead of hovering. */
let blobT: THREE.Texture | undefined;
export function contactShadow(parent: THREE.Object3D, w: number, d: number, x: number, y: number, z: number, a = 0.5, wall = false) {
  blobT ??= picture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }).t;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: '#2a1630', alphaMap: null, map: blobT, transparent: true, opacity: a, depthWrite: false })); m.position.set(x, y, z); if (!wall) m.rotation.x = -Math.PI / 2; m.renderOrder = 1; parent.add(m); return m;
}
