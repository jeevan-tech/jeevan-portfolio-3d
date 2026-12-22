import * as THREE from 'three';
import { Character, mixPose, type Assets, type Pose } from '../character';
import { jobs } from '../data';
import { add, box, Spring, clamp, contactShadow, cyl, damp, mat, picture, plaster, reduced, spare, STAND, sun, walkPose, type Stage } from './kit';

const GAP = 3.4;
export interface Career extends Stage { index: number }
export function career(a: Assets, el: HTMLElement, env: THREE.Texture): Career {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1.5, 0.1, 60); scene.environment = env; scene.environmentIntensity = 0.45;
  const bg = '#b9cfe8'; scene.background = new THREE.Color(bg); scene.fog = new THREE.Fog(bg, 9, 17);
  const strokes = plaster('70,104,160'); strokes.repeat.set(16, 8); const ground = add(scene, new THREE.PlaneGeometry(90, 40), mat('#b2cbe7', 0.95, { map: strokes }), 10, 0, 0, false); ground.rotation.x = -Math.PI / 2;
  // the path is a necktie: navy with its two stripes
  const tie = picture(512, 128, (c) => { c.fillStyle = '#1c2542'; c.fillRect(0, 0, 512, 128); for (let x = -256; x < 768; x += 128) { c.strokeStyle = '#7ea6f0'; c.lineWidth = 12; c.beginPath(); c.moveTo(x, 128); c.lineTo(x + 128, 0); c.stroke(); c.strokeStyle = '#eef3fb'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 30, 128); c.lineTo(x + 158, 0); c.stroke(); } });
  tie.t.wrapS = THREE.RepeatWrapping; const len = GAP * 6 + 5; tie.t.repeat.x = len / 3.2;
  const path = add(scene, new THREE.PlaneGeometry(len, 0.8), mat('#fff', 0.9, { map: tie.t }), GAP * 3 + 0.5, 0.004, 0, false); path.rotation.x = -Math.PI / 2;

  // painted hills, paper clouds and clipped trees drift past at their own speeds
  const layer = (z: number, color: string, amp: number, base: number, f: number, s: number) => { const sh = new THREE.Shape(); sh.moveTo(-14, -1); for (let x = -14; x <= 40; x += 0.4) sh.lineTo(x, base + amp * (Math.sin(x * f + s) + 0.45 * Math.sin(x * f * 2.1 + s * 3))); sh.lineTo(40, -1); const g = new THREE.ShapeGeometry(sh), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25); const t = strokes.clone(); t.repeat.set(1, 1); t.needsUpdate = true; return add(scene, g, new THREE.MeshBasicMaterial({ color, map: t, fog: false }), 0, 0, z, false); };
  const far = layer(-9, '#9dbbe0', 0.5, 2.2, 0.42, 1), mid = layer(-7, '#86a8d3', 0.42, 1.35, 0.6, 4), near = layer(-5, '#7398c8', 0.26, 0.72, 0.85, 2);
  const puff = new THREE.SphereGeometry(1, 24, 18), cotton = new THREE.MeshLambertMaterial({ color: '#f7faff', emissive: '#b9cbe6', emissiveIntensity: 0.35, fog: false }), sky = new THREE.Group(); scene.add(sky);
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(); c.position.set(-4 + i * 3.9, 2.75 + (i * 0.618 % 1) * 0.4, -8); [[0, 0, 0.42], [0.46, -0.07, 0.3], [-0.45, -0.08, 0.32], [0.16, 0.17, 0.3]].forEach(([x, y, r]) => { const m = add(c, puff, cotton, x, y, 0, false); m.scale.set(r * 1.15, r * 0.78, r * 0.6); m.receiveShadow = false; }); sky.add(c); }
  const crown = mat('#3f7a62', 0.85), crown2 = mat('#5d9678', 0.85), bark = mat('#7b4c30', 0.8);
  for (let i = 0; i < 13; i++) { const t = new THREE.Group(), k = 0.7 + (i * 0.618 % 1) * 0.5; t.position.set(-2.4 + i * 2.1 + (i % 2) * 0.5, 0, -3.1 - (i % 3) * 0.55); t.scale.setScalar(k); add(t, cyl(0.035, 0.05, 0.5, 10), bark, 0, 0.25, 0); const a = add(t, puff, i % 2 ? crown : crown2, 0, 0.78, 0); a.scale.set(0.3, 0.4, 0.3); const b = add(t, puff, i % 2 ? crown2 : crown, 0.13, 0.62, 0.08); b.scale.setScalar(0.2); contactShadow(t, 1, 0.7, 0.05, 0.006, 0, 0.35); scene.add(t); }
  const navy = mat('#1c2542', 0.5), white = mat('#f4f7fc', 0.6), blue = mat('#5f7ea6', 0.6), corn = mat('#7ea6f0', 0.5), clay = mat('#d2693f', 0.65), wood = mat('#a06a3f', 0.6), amber = mat('#f0b254', 0.5), rubber = mat('#20242f', 0.8);
  const spots = jobs.map((j, i) => {
    const g = new THREE.Group(); g.position.set(i * GAP + 0.5, 0, -1.25); g.scale.setScalar(0.88); scene.add(g);
    contactShadow(g, 2.5, 1.3, 0, 0.007, 0, 0.42);
    const yr = picture(512, 200, (c) => { c.fillStyle = '#1c2542'; c.font = '800 210px "Gabarito Variable"'; c.textAlign = 'center'; c.fillText(j.from.slice(-4), 256, 170); });
    const y = add(scene, new THREE.PlaneGeometry(1.15, 0.45), mat('#fff', 0.9, { map: yr.t, transparent: true }), i * GAP, 0.006, 0.78, false); y.rotation.x = -Math.PI / 2; return g;
  });
  const [s0, s1, s2, s3, s4, s5, s6] = spots;
  { // a browser window
    add(s0, box(1.5, 1.05, 0.08, 0.04), white, 0, 0.82, 0); add(s0, box(1.5, 0.17, 0.09, 0.04), navy, 0, 1.27, 0.002); [clay, amber, corn].forEach((m, i) => add(s0, new THREE.SphereGeometry(0.028, 16, 12), m, -0.64 + i * 0.09, 1.27, 0.05));
    add(s0, box(0.62, 0.5, 0.03), corn, -0.34, 0.8, 0.05); [0.52, 0.4, 0.46].forEach((w, i) => add(s0, box(w, 0.06, 0.03), blue, 0.08 + w / 2, 0.98 - i * 0.15, 0.05)); add(s0, box(0.3, 0.1, 0.04), clay, 0.23, 0.5, 0.05); add(s0, box(0.9, 0.3, 0.3), navy, 0, 0.15, 0);
  }
  { // a cup of Java
    add(s1, new THREE.LatheGeometry([[0, 0.05], [0.3, 0.05], [0.42, 0.3], [0.46, 0.72], [0.42, 0.72], [0.38, 0.3], [0, 0.1]].map((p) => new THREE.Vector2(p[0], p[1])), 64), white); add(s1, cyl(0.415, 0.4, 0.02, 64), mat('#5a331d', 0.25), 0, 0.64, 0); add(s1, cyl(0.62, 0.5, 0.05, 64), white, 0, 0.03, 0);
    const h = add(s1, new THREE.TorusGeometry(0.17, 0.04, 16, 40), white, 0.5, 0.42, 0); h.scale.y = 1.15;
    for (const x of [-0.14, 0, 0.14]) add(s1, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map((k) => new THREE.Vector3(x + Math.sin(k * 1.7) * 0.06, 0.8 + k * 0.12, 0))), 40, 0.02, 10), clay);
  }
  { // a scent bottle
    const glass = mat('#9dbcf2', 0.08, { transparent: true, opacity: 0.6 }); add(s2, box(0.82, 0.86, 0.36, 0.1), glass, 0, 0.46, 0); add(s2, box(0.7, 0.5, 0.26, 0.07), amber, 0, 0.33, 0); add(s2, cyl(0.11, 0.11, 0.1), amber, 0, 0.93, 0); add(s2, box(0.34, 0.26, 0.26, 0.04), navy, 0, 1.1, 0); add(s2, box(0.4, 0.24, 0.02), white, 0, 0.42, 0.185);
  }
  { // a truck
    add(s3, box(1.5, 0.82, 0.62, 0.03), white, -0.3, 0.72, 0); add(s3, box(1.5, 0.09, 0.63), amber, -0.3, 0.5, 0.002); add(s3, box(0.46, 0.6, 0.58, 0.07), clay, 0.72, 0.56, 0); add(s3, box(0.2, 0.24, 0.6, 0.02), navy, 0.87, 0.67, 0); add(s3, box(2, 0.08, 0.5), navy, -0.02, 0.27, 0);
    for (const x of [-0.85, -0.5, 0.65]) for (const z of [-0.25, 0.25]) { const w = add(s3, cyl(0.15, 0.15, 0.11), rubber, x, 0.15, z); w.rotation.x = Math.PI / 2; const c = add(s3, cyl(0.06, 0.06, 0.12), white, x, 0.15, z); c.rotation.x = Math.PI / 2; }
  }
  { // a sprint board
    add(s4, box(1.7, 1.05, 0.05, 0.02), white, 0, 1.0, 0); for (const x of [-0.75, 0.75]) add(s4, box(0.06, 1.5, 0.06), wood, x, 0.75, -0.05); for (const x of [-0.28, 0.28]) add(s4, box(0.01, 0.9, 0.06), blue, x, 1, 0);
    [[-0.56, 1.28, amber], [-0.56, 1.02, corn], [-0.56, 0.76, clay], [0, 1.28, corn], [0, 1.02, amber], [0.56, 1.28, corn], [0.56, 1.02, corn], [0.56, 0.76, amber]].forEach(([x, y, m], i) => { add(s4, box(0.34, 0.19, 0.03, 0.01), m as THREE.Material, x as number, y as number, 0.035).rotation.z = ((i * 7) % 5 - 2) * 0.02; });
  }
  { // infrastructure, block by block
    const c = box(0.4, 0.4, 0.4, 0.04); [[-0.45, 0.2, navy], [0, 0.2, blue], [0.45, 0.2, navy], [-0.22, 0.62, corn], [0.23, 0.62, blue], [0, 1.04, amber]].forEach(([x, y, m], i) => { add(s5, c, m as THREE.Material, x as number, y as number, 0).rotation.y = (i % 2 ? 1 : -1) * 0.07; });
  }
  const cloud = new THREE.Group(); { // a cloud over its servers
    s6.add(cloud); cloud.position.y = 1.5; [[0, 0, 0.3], [-0.34, -0.06, 0.22], [0.34, -0.05, 0.24], [0.14, 0.17, 0.22], [-0.16, 0.13, 0.2]].forEach(([x, y, r]) => add(cloud, new THREE.SphereGeometry(r, 32, 24), white, x, y, 0));
    for (const x of [-0.42, 0, 0.42]) { add(s6, box(0.34, 0.88, 0.4, 0.03), navy, x, 0.44, 0); for (let k = 0; k < 4; k++) { add(s6, box(0.27, 0.14, 0.02, 0.01), blue, x, 0.17 + k * 0.18, 0.2); add(s6, new THREE.SphereGeometry(0.014, 10, 8), k % 3 ? corn : amber, x + 0.1, 0.17 + k * 0.18, 0.215, false); } }
  }
  const me = new Character(a); scene.add(me.root); contactShadow(me.root, 0.75, 0.6, 0, 0.009, 0, 0.5);
  const key = sun('#fff1da', 3.2, [-2.6, 4.6, 3.6], [0, 0.6, -0.4], 3.4, 2048); scene.add(key, key.target, new THREE.HemisphereLight('#eaf2ff', '#8fb0d6', 0.7)); spare(scene, 'rim');
  let x = 0, prev = 0, go = 0, face = 0.35, dir = 1, shiftX = 0, shiftY = 0, ph = 0, S = 0.3; const turnS = new Spring(0.2, 1.25, 0.72), lean = new Spring(0, 1.6, 0.5);
  const self: Career = {
    el, scene, camera, index: 0,
    resize(r) { camera.aspect = r; const tall = r < 1; camera.fov = tall ? 34 : 29; shiftX = tall ? 0.15 : 1.12; shiftY = tall ? 0.15 : 0.72; camera.updateProjectionMatrix(); },
    update(t, dt, p) {
      const raw = clamp(p) * 6, i = Math.round(raw), d = raw - i, held = i + Math.sign(d) * 0.5 * Math.pow(Math.abs(d) * 2, 2.4); // linger at each stop
      x = damp(x, held * GAP, 8, dt); const v = (x - prev) / Math.max(dt, 1e-3); prev = x; self.index = clamp(Math.round(x / GAP), 0, 6);
      const moving = clamp(Math.abs(v) / 0.7); go = damp(go, moving, 9, dt); if (Math.abs(v) > 0.12) dir = Math.sign(v);
      const walk = go > 0.22; face = turnS.to(walk ? dir * 1.08 : 0.2, dt); const push = lean.to(clamp(Math.abs(v) / 4, 0, 1), dt);
      const L = 1.06 + clamp(Math.abs(v) * 0.3, 0, 0.5); S = damp(S, L * 0.3, 8, dt); ph += (Math.abs(v) * dt) / L; // stride lengthens with pace, so feet stay put
      me.root.position.x = x - 0.35; me.root.rotation.y = face;
      const b = reduced ? 0 : Math.sin(t * 1.4), g = reduced ? 0 : go, sway = reduced ? 0 : Math.sin(t * 0.55), look = -face * 0.62; // he keeps an eye on you while he walks
      const idle: Pose = { ...STAND, hipsX: sway * 0.012, hipsRot: [0, sway * 0.02, sway * 0.018], chest: [b * 0.009, -sway * 0.03, -sway * 0.016], neck: [0, 0.03, 0], head: [b * 0.006, -face * 0.5 + sway * 0.05, 0] }; for (const s of ['L', 'R'] as const) [idle[`leg${s}`], idle[`shin${s}`]] = me.reach(idle, 'leg', s, [s === 'L' ? 0.12 : -0.12, 0.105, -0.004], [s === 'L' ? 0.2 : -0.2, 0, 1]);
      const stride = walkPose(me, ph, S, dir * Math.PI / 2 - face, look); stride.spine = [(stride.spine?.[0] ?? 0) + push * 0.07 + lean.v * 0.012, stride.spine?.[1] ?? 0, stride.spine?.[2] ?? 0]; idle.spine = [lean.v * 0.02, 0, 0];
      me.apply(mixPose(idle, stride, clamp(g * 1.15))); me.gazeTarget.set(go > 0.3 ? -dir * 0.25 : 0, 0); me.mood = go > 0.3 ? 0.1 : 0.2; me.joy = 0.5; me.live(t, dt);
      camera.position.set(x + shiftX + 0.5, 1.75, camera.aspect < 1 ? 8.2 : 6.6); camera.lookAt(x + shiftX, shiftY, -0.4);
      far.position.x = x * 0.62; mid.position.x = x * 0.45; near.position.x = x * 0.26; sky.position.x = x * 0.7 + (reduced ? 0 : t * 0.02 % 4);
      key.position.x = x - 2.6; key.target.position.x = x; cloud.position.y = 1.5 + (reduced ? 0 : Math.sin(t) * 0.03);
    },
  };
  return self;
}
