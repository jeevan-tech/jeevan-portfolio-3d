import * as THREE from 'three';
/** Hair as tapered, strand-grooved locks. The front locks are traced over the portrait (x,y in its 3x head crop). */
type P2 = [number, number];
const FRONT: [P2[], number, number][] = [ // path, width px, layer lift
  [[[600, 170], [575, 112], [505, 88], [425, 100], [372, 92]], 62, 0], [[[590, 190], [520, 120], [420, 98], [330, 118], [270, 160]], 74, .002],
  [[[560, 170], [450, 130], [340, 140], [265, 195], [235, 190], [222, 140], [245, 124]], 70, .003],
  [[[545, 190], [430, 155], [335, 180], [270, 240], [262, 305], [315, 342], [360, 318]], 78, .007],
  [[[330, 190], [240, 205], [175, 250], [142, 262], [130, 222], [152, 202]], 64, .004],
  [[[340, 240], [235, 250], [160, 300], [150, 365], [200, 408], [268, 396], [292, 356]], 76, .008],
  [[[230, 300], [160, 300], [112, 322], [98, 345], [104, 318]], 52, .004], [[[270, 340], [200, 350], [130, 372], [106, 420], [122, 445]], 62, .004],
  [[[400, 290], [330, 300], [290, 345], [250, 392], [215, 402]], 60, .006],
  [[[585, 250], [500, 205], [420, 228], [384, 300], [398, 362], [440, 386], [470, 378]], 82, .014],
  [[[575, 300], [510, 265], [450, 285], [428, 330], [446, 366], [468, 378]], 62, .012], [[[560, 330], [510, 312], [470, 322], [440, 346]], 46, .007],
  [[[590, 190], [632, 152], [690, 160], [728, 188], [736, 168], [716, 152]], 58, .002], [[[580, 235], [650, 195], [725, 215], [770, 262], [784, 290]], 72, .004],
  [[[580, 270], [655, 245], [735, 275], [778, 330], [818, 318]], 70, .007], [[[575, 310], [635, 285], [700, 318], [716, 372], [680, 408], [640, 396]], 76, .012],
  [[[590, 340], [625, 345], [650, 385], [690, 412], [740, 396], [762, 360]], 58, .01], [[[700, 290], [762, 320], [790, 370], [786, 425], [748, 446], [716, 428]], 64, .007],
  [[[740, 340], [785, 372], [800, 410], [780, 455], [758, 466]], 50, .004],
];
const C = new THREE.Vector3(0, 1.612, -0.012), RX = 0.1095, RY = 0.104, RZ = 0.111;

export function buildLocks(origin: THREE.Vector3): THREE.BufferGeometry {
  let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const SEG = 11, RAD = 5;
  const lock = (pts: THREE.Vector3[], w: number, flat = 0.5, shade = 1, seg = SEG) => {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), base = pos.length / 3, offs = R() * 4;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = c.getPointAt(t), T = c.getTangentAt(t), up = p.clone().sub(C).normalize();
      const S = new THREE.Vector3().crossVectors(T, up).normalize(), N = new THREE.Vector3().crossVectors(S, T).normalize();
      const k = w * Math.min(1, 0.45 + t * 2.4) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.75) + 0.00025;
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const q = p.clone().addScaledVector(S, ca * k).addScaledVector(N, sa * k * flat);
        const n = S.clone().multiplyScalar(ca * flat).addScaledVector(N, sa).normalize();
        pos.push(q.x - origin.x, q.y - origin.y, q.z - origin.z); nor.push(n.x, n.y, n.z); uv.push((j / RAD) * 2 + offs, t * 0.35 + offs);
        const ao = THREE.MathUtils.clamp(0.42 + sa * 0.45 + Math.abs(ca) * 0.06, 0.1, 1) * (0.72 + 0.28 * t), v = shade * (0.9 + 0.1 * t);
        col.push(v, v, v, ao);
      }
    }
    const row = RAD + 1;
    for (let i = 0; i < seg; i++) for (let j = 0; j < RAD; j++) { const a = base + i * row + j, b = a + row; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  // traced front: lift the 2D paths onto the hair dome
  for (const [path, w, lift] of FRONT) {
    const at = ([cx, cy]: P2, e: number) => {
      const x = (cx / 3 - 150) / 1000, y = 1.755 - cy / 3000, r2 = ((x - C.x) / RX) ** 2 + ((y - C.y) / RY) ** 2;
      const z = r2 < 1 ? C.z + RZ * Math.sqrt(1 - r2) : C.z - 0.01; return new THREE.Vector3(x, y, z + e);
    };
    lock(path.map((p) => at(p, lift + 0.005)), w / 6000);
  }
  // crown, sides and back: short overlapping waves
  const dome = (th: number, ph: number, e: number) => new THREE.Vector3(C.x + Math.sin(ph) * Math.sin(th) * (RX + e), C.y + Math.cos(ph) * (RY + e), C.z + Math.sin(ph) * Math.cos(th) * (RZ + e));
  // loose curls: each grows along the hair's flow, arches off the scalp, then winds in on itself
  const curl = (th: number, ph: number, len: number, w: number, turn: number, lift: number, head: number) => {
    let a = th, b = ph, dir = head; const n = 9, pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1); pts.push(dome(a, b, lift * Math.sin(Math.min(1, t * 1.15) * 2.75) - 0.008 * (1 - Math.min(1, t * 4)) + t * t * 0.004));
      const step = (len / n) / RY; dir += (turn / n) * (0.25 + t * 1.7); a += (Math.sin(dir) * step) / Math.max(0.3, Math.sin(b)); b += Math.cos(dir) * step;
    }
    lock(pts, w, 0.46, 0.92 + R() * 0.16);
  };
  const G = 2.399963, N = 270;
  for (let i = 0; i < N; i++) {
    const ph = Math.acos(1 - (i + 0.5) / N * 1.0), th = (i * G) % (Math.PI * 2), front = Math.cos(th) * Math.sin(ph);
    if (front > 0.36 && ph > 0.36 && !(Math.abs(Math.sin(th)) > 0.66 && ph < 1.12)) continue;             // the traced fringe lives here
    if (ph > 1.35 && Math.abs(Math.sin(th)) > 0.6 && Math.cos(th) > -0.2) continue; // clear of the ears
    const s = R() > 0.5 ? 1 : -1, low = THREE.MathUtils.smoothstep(ph, 0.55, 1.35);
    curl(th + (R() - 0.5) * 0.14, ph - 0.14 + (R() - 0.5) * 0.1, (0.094 + R() * 0.036) * (1 - low * 0.58), (0.0108 + R() * 0.003) * (1 - low * 0.35), s * (1.9 + R() * 1.9), (0.013 + R() * 0.008) * (1 - low * 0.75), (R() - 0.5) * 1.3 - s * (0.5 - low * 1.5));
  }
  // short sides and back: rows of clipped tufts, shingled from the hairline up, combed down and back
  const scalp = (th: number, y: number, e: number) => { // close-cropped surface over the skull
    const s = Math.sin(th), c = Math.cos(th), k1 = Math.sqrt(Math.max(0, 1 - ((y - 1.582) / 0.11) ** 2)), k2 = Math.sqrt(Math.max(0, 1 - ((y - 1.5) / 0.0825) ** 2)), q = THREE.MathUtils.smoothstep(y, 1.49, 1.56);
    const rx = Math.max(0.0955 * k1, 0.0905 * k2 * (1 - q)) + 0.0045 + 0.011 * THREE.MathUtils.smoothstep(y, 1.5, 1.57) + e, rz = Math.max(0.104 * k1, 0.088 * k2 * (1 - q)) + 0.0045 + 0.011 * THREE.MathUtils.smoothstep(y, 1.5, 1.57) + e;
    return new THREE.Vector3(s * rx, y, (k1 * 0.104 > 0.088 * k2 * (1 - q) ? -0.008 : 0.01 - 0.018 * q) + c * rz); };
  const line = (z: number) => { const P = [[-0.12, 1.43], [-0.05, 1.468], [-0.004, 1.512], [0.012, 1.522], [0.028, 1.524], [0.045, 1.575], [0.07, 1.6]]; if (z <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (z <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (z - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return 1.7; };
  for (let rw = 1; rw < 14; rw++) for (let i = 0; i < 40; i++) {
    const y = 1.455 + rw * 0.0158 + (R() - 0.5) * 0.009, th = Math.PI * 0.36 + ((i + (rw % 2) * 0.5 + (R() - 0.5) * 0.6) / 40) * Math.PI * 1.28, sd = Math.sign(Math.sin(th)) || 1, up = rw / 13, l = (0.0155 + up * 0.026 + R() * 0.006), back = (0.1 + R() * 0.16) * sd, lift = 0.0015 + up * up * 0.011 + R() * 0.002;
    const at = (t: number, e: number) => scalp(th + back * t, y - l * t, e), tip = at(1, 0); if (tip.y < line(tip.z) + 0.0055 || Math.hypot((Math.abs(tip.x) - 0.112) / 0.024, (tip.y - 1.52) / 0.034, tip.z / 0.028) < 1) continue;
    lock([at(0, -0.003), at(0.35, lift), at(0.7, lift * 0.9), at(1, 0.0005)], 0.0072 + up * 0.0034 + R() * 0.0018, 0.34, 0.8 + R() * 0.3, 4);
  }
  // tips that break the silhouette, as in the portrait
  for (let i = 0; i < 46; i++) {
    const a = -1.22 + 2.44 * ((i + R() * 0.7) / 46), z0 = -0.05 + ((i * 0.618) % 1) * 0.1, s = (i % 3 ? Math.sign(a) || 1 : -Math.sign(a) || 1), l = 0.011 + R() * 0.009;
    const p = (da: number, e: number, dz: number) => { const q = a + da * s, z = z0 + dz, k = Math.sqrt(Math.max(0.1, 1 - (z / RZ) ** 2)); return new THREE.Vector3(C.x + Math.sin(q) * (RX * k + e), C.y + Math.cos(q) * (RY * k + e), C.z + z); };
    lock([p(-0.34, -0.004, 0), p(-0.16, l * 0.75, 0.004), p(0.04, l * 1.1, 0.008), p(0.2, l * 0.9, 0.011), p(0.27, l * 0.45, 0.013), p(0.2, l * 0.2, 0.014)], 0.0075 + R() * 0.0035, 0.5);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  return g;
}
