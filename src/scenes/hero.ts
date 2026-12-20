import * as THREE from 'three';
import gsap from 'gsap';
import { Character, mixPose, type Assets, type Pose } from '../character';
import { add, box, clamp, Spring, contactShadow, cyl, damp, hyd, mat, picture, plaster, reduced, SIT, smooth, sun, timber, wavePose, type Stage } from './kit';

type V3 = [number, number, number];
export interface Hero extends Stage { pointer: THREE.Vector2; night: boolean; toggle(): void; wave(): void; intro(): void; warm(r: THREE.WebGLRenderer): Promise<unknown>; hit(x: number, y: number): 'lamp' | 'jeevan' | null }

export function hero(a: Assets, el: HTMLElement, env: THREE.Texture): Hero {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1.5, 0.1, 40); scene.environment = env;
  const wallDay = new THREE.Color('#e2bd88'), wallNight = new THREE.Color('#33406b');
  const strokes = plaster(); strokes.repeat.set(4.4, 2.5); const grain = timber(5, '#a5673c', '#4c2712', '#d99a63'); grain.repeat.set(0.8, 0.8);
  const wall = new THREE.MeshLambertMaterial({ color: '#e2bd88', map: strokes, bumpMap: strokes, bumpScale: 0.7 }), wood = mat('#e9d3c4', 0.48, { map: grain }), navy = mat('#1c2542', 0.6), cream = mat('#f2eadb', 0.7), metal = mat('#c9cdd6', 0.3, { metalness: 0.7 }), leaf = mat('#ffffff', 0.55, { side: THREE.DoubleSide }), clay = mat('#c8663f', 0.85);
  add(scene, new THREE.PlaneGeometry(14, 8), wall, 0, 2.5, -1.15, false);
  const floor = add(scene, new THREE.PlaneGeometry(14, 8), new THREE.MeshLambertMaterial({ color: '#e2c4a4', map: (() => { const t = timber(19, '#b98a5c', '#6b431f', '#e0b582'); t.repeat.set(5, 9); return t; })() }), 0, 0, 1, false); floor.rotation.x = -Math.PI / 2;

  // the name, sign-painted on the wall so the light falls across it
  const W = 1500, H = 1000, sign = picture(W, H, (c) => {
    c.fillStyle = '#1c2542'; c.font = '800 440px "Gabarito Variable"'; c.textBaseline = 'alphabetic'; c.letterSpacing = '-12px';
    c.fillText('Jeevan', 10, 400); c.fillText('Baliji', 10, 800);
  });
  const lit = picture(W, H, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#fff'; c.font = '800 440px "Gabarito Variable"'; c.letterSpacing = '-12px'; c.fillText('Jeevan', 10, 400); c.fillText('Baliji', 10, 800); });
  const signM = mat('#ffffff', 0.95, { map: sign.t, transparent: true, emissiveMap: lit.t, emissive: '#ffd59a', emissiveIntensity: 0 });
  const name = add(scene, new THREE.PlaneGeometry(1, H / W), signM, 0, 1.4, -1.145, false);
  // the name arrives the way a sign painter lays it on: one loaded stroke per line, bristles trailing
  const paintOn = { value: reduced ? 2 : 0 };
  signM.onBeforeCompile = (s) => { s.uniforms.uOn = paintOn; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOn; float h1(float n) { return fract(sin(n * 91.17) * 4375.5); } float n1(float x) { float i = floor(x); return mix(h1(i), h1(i + 1.0), smoothstep(0.0, 1.0, fract(x))); }')
    .replace('#include <map_fragment>', `#include <map_fragment>
      float line = step(vMapUv.y, 0.56); float bristle = n1(vMapUv.y * 170.0) * 0.6 + n1(vMapUv.y * 620.0) * 0.4;
      float head = (uOn - line) * 1.35 - 0.12 - bristle * 0.2 * (1.0 - smoothstep(0.9, 1.0, uOn - line)); float wet = smoothstep(0.0, 0.02, head - vMapUv.x);
      diffuseColor.a *= wet; float drag = n1(vMapUv.y * 260.0 + n1(vMapUv.x * 5.0) * 3.0) * n1(vMapUv.x * 9.0 + line * 7.0 + floor(vMapUv.y * 90.0));
      diffuseColor.rgb += vec3(0.10, 0.11, 0.17) * smoothstep(0.35, 0.8, drag) * 0.34;`); };
  const halo = new THREE.PointLight('#ffb765', 0, 3.2, 1.6); scene.add(halo);

  const set = new THREE.Group(); scene.add(set);
  // desk
  add(set, box(1.72, 0.05, 0.82, 0.018), wood, -0.04, 0.69, 0.62);
  add(set, box(1.6, 0.62, 0.03), wood, -0.04, 0.36, 0.9);
  for (const x of [-0.82, 0.74]) add(set, box(0.06, 0.67, 0.7), wood, x, 0.335, 0.6);
  add(set, box(0.72, 0.05, 0.52, 0.018), wood, -0.54, 0.6899, 0.06); add(set, box(0.66, 0.6, 0.03), wood, -0.54, 0.36, -0.18); // the return of the desk, where the laptop lives
  contactShadow(set, 2.3, 1.5, 0, 0.004, 0.55, 0.55); contactShadow(scene, 1.5, 1.5, 0.64, 1.0, -1.143, 0.22, true);
  const pulls = new THREE.Group(); set.add(pulls);
  // drawers, pulls and a lip along the top
  for (const x of [-0.56, 0.48]) { add(set, box(0.44, 0.2, 0.02, 0.008), wood, x, 0.52, 0.915); add(set, box(0.44, 0.2, 0.02, 0.008), wood, x, 0.29, 0.915); for (const y of [0.52, 0.29]) { const k = add(pulls, cyl(0.006, 0.006, 0.12, 12), metal, x, y, 0.94); k.rotation.z = Math.PI / 2; } }
  add(set, box(0.54, 0.43, 0.02, 0.008), wood, -0.04, 0.405, 0.913);
  // chair
  const seat = new THREE.Group(); set.add(seat);
  const leather = mat('#1c2542', 0.42); for (let i = 0; i < 4; i++) add(seat, box(0.132, 0.7, 0.1, 0.045), leather, (i - 1.5) * 0.128, 0.87 - Math.abs(i - 1.5) * 0.012, -0.28 + Math.abs(i - 1.5) * 0.02); add(seat, box(0.56, 0.76, 0.04, 0.02), navy, 0, 0.86, -0.33); add(seat, box(0.52, 0.09, 0.5, 0.04), navy, 0, 0.45, -0.02); add(seat, cyl(0.03, 0.03, 0.42), metal, 0, 0.2, -0.05);
  // the laptop he works on, three-quarter on so the keys and his fingers stay in view
  const DESK = -0.98, REACH = 0.475, lap = new THREE.Group(); lap.position.set(Math.sin(DESK) * REACH, 0.716, Math.cos(DESK) * REACH); lap.rotation.y = DESK; set.add(lap);
  const alu = mat('#b9bfcb', 0.34, { metalness: 0.55 }), keyM = mat('#20273d', 0.55); add(lap, box(0.38, 0.013, 0.26, 0.006), alu, 0, 0.0075, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.014, 0.128); lid.rotation.x = 0.34; lap.add(lid); add(lid, box(0.38, 0.25, 0.009, 0.0045), alu, 0, 0.125, 0);
  add(lap, box(0.34, 0.002, 0.118, 0.001), mat('#161b2c', 0.7), 0, 0.0135, 0.052, false); add(lap, box(0.11, 0.0012, 0.068, 0.0006), mat('#a4abb9', 0.3, { metalness: 0.5 }), 0, 0.0142, -0.068, false);
  const COLS = 13, ROWS = 5, keys = new THREE.InstancedMesh(box(0.0222, 0.005, 0.0186, 0.002), keyM, COLS * ROWS), km = new THREE.Matrix4(), down = new Float32Array(COLS * ROWS), keyAt = (c: number, r: number) => new THREE.Vector3((c - 6) * 0.0254, 0.0162, 0.0965 - r * 0.0222);
  for (let i = 0; i < COLS * ROWS; i++) { const k = keyAt(i % COLS, (i / COLS) | 0); keys.setMatrixAt(i, km.makeTranslation(k.x, k.y, k.z)); keys.setColorAt(i, new THREE.Color('#ffffff')); } keys.receiveShadow = true; lap.add(keys);
  // what he is typing, a character at a time
  const SRC = ['resource "aws_instance" "web" {', '  ami           = var.image', '  instance_type = "t3.large"', '  tags = { Owner = "jeevan" }', '}', '', 'pipeline {', "  stage('Build')  { sh 'mvn package' }", "  stage('Deploy') { sh './ship.sh' }", '}', ''];
  let typed = 150; const code = picture(640, 416, () => {}), screenM = new THREE.MeshBasicMaterial({ map: code.t, toneMapped: false });
  const type = (n: number) => code.redraw((c) => {
    c.fillStyle = '#10162b'; c.fillRect(0, 0, 640, 416); c.fillStyle = '#1b2342'; c.fillRect(0, 0, 640, 34); ['#c8663f', '#f0b254', '#8ee0ae'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(22 + i * 22, 17, 6, 0, 7); c.fill(); });
    let left = n, l = 0; const lines: [string, number][] = []; while (left >= 0 && l < 400) { const w = SRC[l % SRC.length]; lines.push([w.slice(0, left), l]); left -= w.length + 1; l++; }
    c.font = '500 25px "JetBrains Mono", monospace'; const show = lines.slice(-11); show.forEach(([w, k], i) => { const y = 70 + i * 32; c.fillStyle = '#46527f'; c.fillText(String(k % 99 + 1).padStart(2), 12, y); let x = 60; for (const tok of w.match(/"[^"]*"?|'[^']*'?|[A-Za-z_]+|\s+|./g) ?? []) { c.fillStyle = /^["']/.test(tok) ? '#f0c27a' : /^(resource|pipeline|stage|sh|tags)$/.test(tok) ? '#8fb4ff' : /^[A-Za-z_]/.test(tok) ? '#e3eafc' : '#8e9ccb'; c.fillText(tok, x, y); x += tok.length * 15; } if (i === show.length - 1) { c.fillStyle = '#f0b254'; c.fillRect(x + 1, y - 21, 12, 27); } });
  }); type(typed);
  const scr = add(lid, new THREE.PlaneGeometry(0.362, 0.232), screenM, 0, 0.127, -0.0048, false); scr.rotation.y = Math.PI; scr.receiveShadow = false;
  const stripe = picture(128, 128, (c) => { c.fillStyle = '#1c2542'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.save(); c.clip(); c.strokeStyle = '#7ea6f0'; c.lineWidth = 12; c.beginPath(); c.moveTo(0, 110); c.lineTo(128, 30); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 80); c.lineTo(128, 0); c.stroke(); c.restore(); });
  add(lid, new THREE.PlaneGeometry(0.075, 0.075), mat('#fff', 0.5, { map: stripe.t, transparent: true }), 0, 0.13, 0.0052, false);
  const glow = new THREE.PointLight('#9fc0ff', 0.0, 1.6); glow.position.set(-0.36, 0.95, 0.2); set.add(glow);
  contactShadow(set, 0.5, 0.38, Math.sin(DESK) * REACH, 0.7163, Math.cos(DESK) * REACH, 0.55).rotation.z = DESK; contactShadow(set, 0.34, 0.28, 0.63, 0.7175, 0.48, 0.5); contactShadow(set, 0.15, 0.15, 0.36, 0.7175, 0.86, 0.55);
  // an open notebook with a pen, and brushes in a jar
  const note = new THREE.Group(); note.position.set(0.1, 0.717, 0.83); note.rotation.y = -0.16; set.add(note);
  const ruled = picture(256, 180, (c) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 256, 180); c.strokeStyle = '#b9c8e6'; c.lineWidth = 1.5; for (let y = 26; y < 176; y += 15) { c.beginPath(); c.moveTo(12, y); c.lineTo(244, y); c.stroke(); } c.strokeStyle = '#24346b'; c.lineWidth = 2.6; const r = [0.6, 0.9, 0.35, 0.8, 0.5, 0.7]; r.forEach((w, i) => { c.beginPath(); for (let x = 18; x < 18 + w * 200; x += 4) c.lineTo(x, 22 + i * 15 + Math.sin(x * 0.7 + i) * 2.6 * Math.sin(x * 0.13)); c.stroke(); }); });
  for (const s of [-1, 1]) { add(note, box(0.125, 0.012, 0.17, 0.004), navy, s * 0.064, 0.006, 0); const pg = add(note, new THREE.PlaneGeometry(0.116, 0.16), mat('#fff', 0.9, { map: ruled.t }), s * 0.062, 0.0135, 0, false); pg.rotation.x = -Math.PI / 2; }
  const pen = new THREE.Group(); pen.position.set(0.03, 0.019, 0.02); pen.rotation.set(Math.PI / 2, 0, 0.7); note.add(pen); add(pen, cyl(0.0048, 0.0048, 0.12, 14), clay); add(pen, cyl(0.0048, 0.001, 0.016, 14), metal, 0, -0.067, 0);
  // chai and steam
  const cup = new THREE.Group(); cup.position.set(0.36, 0.717, 0.86); set.add(cup);
  add(cup, new THREE.LatheGeometry([[0, 0], [0.032, 0], [0.036, 0.01], [0.034, 0.05], [0.045, 0.095], [0.041, 0.095], [0.031, 0.05], [0.0, 0.012]].map((p) => new THREE.Vector2(p[0], p[1])), 40), mat('#e9f2f4', 0.15, { transparent: true, opacity: 0.55 }));
  add(cup, cyl(0.037, 0.031, 0.06), mat('#b8733a', 0.4), 0, 0.045, 0);
  const steamT = picture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const steam = Array.from({ length: 5 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamT.t, transparent: true, depthWrite: false, opacity: 0 })); cup.add(s); return s; });
  // books
  [['#7ea6f0', 0.25], ['#f2eadb', 0.23], ['#c8663f', 0.24]].forEach(([c, w], i) => { const b = add(set, box(w as number, 0.036, 0.2, 0.006), mat(c as string, 0.8), 0.63, 0.735 + i * 0.037, 0.48); b.rotation.y = 0.2 - i * 0.16; });
  // lamp
  const lamp = new THREE.Group(); lamp.position.set(0.64, 0.826, 0.47); set.add(lamp);
  const pipe = (p: number[][], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], q[1], q[2]))), 40, r, 10);
  add(lamp, cyl(0.075, 0.08, 0.016), navy, 0, 0.008, 0); add(lamp, pipe([[0, 0, 0], [0.05, 0.22, 0], [0.02, 0.42, 0], [-0.1, 0.5, 0.02]], 0.008), navy);
  const shade = new THREE.Group(); shade.position.set(-0.13, 0.49, 0.02); shade.rotation.z = -0.5; lamp.add(shade);
  add(shade, new THREE.LatheGeometry([[0.018, 0.06], [0.03, 0.055], [0.085, -0.05], [0.08, -0.05], [0.024, 0.048]].map((p) => new THREE.Vector2(p[0], p[1])), 40), mat('#c8663f', 0.5, { side: THREE.DoubleSide }));
  const bulbM = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffc877', emissiveIntensity: 0 }); add(shade, new THREE.SphereGeometry(0.026, 20, 14), bulbM, 0, -0.012, 0, false);
  const spot = new THREE.SpotLight('#ffbf73', 0, 4, 1.05, 0.7, 1.3); spot.position.set(0.5, 1.33, 0.58); spot.target.position.set(-0.08, 0.95, 0.1); set.add(spot, spot.target);
  // plant
  const pot = new THREE.Group(); pot.position.set(0.98, 0, -0.62); set.add(pot); add(pot, cyl(0.17, 0.13, 0.32), clay, 0, 0.5, 0); add(pot, cyl(0.2, 0.2, 0.34), cream, 0, 0.17, 0);
  const leafG = (() => { const g = new THREE.PlaneGeometry(1, 1, 8, 26), p = g.attributes.position, col: number[] = [], c1 = new THREE.Color('#1f5a44'), c2 = new THREE.Color('#7fb277'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i) + 0.5, w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.8) * (1 - t * 0.25) + 0.02; p.setXYZ(i, u * w, t * 1.0 - 0.04 * t * t, Math.abs(u) * w * 0.32 + t * t * 0.0); c.copy(c1).lerp(c2, Math.max(0, 1 - Math.abs(Math.abs(u) - 0.02) * 6) * 0.75 + (0.5 + 0.5 * Math.sin(t * 46 + Math.abs(u) * 5)) * 0.16 + Math.pow(Math.abs(u), 6) * 0.5); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })(); leaf.vertexColors = true; const leaves: THREE.Mesh[] = [];
  for (let i = 0; i < 13; i++) { const g = new THREE.Group(), l = add(g, leafG, leaf, 0, 0, 0); l.scale.set(0.085, 0.62 + (i % 3) * 0.13, 0.085); g.position.y = 0.62; g.rotation.set(0.0, i * 2.4, 0); const h = new THREE.Group(); h.rotation.x = 0.14 + (i % 5) * 0.14; g.remove(l); h.add(l); g.add(h); pot.add(g); leaves.push(l); }
  contactShadow(set, 0.8, 0.8, 0.98, 0.004, -0.6, 0.5);
  // clock showing Hyderabad time
  const clock = new THREE.Group(); set.add(clock);
  const ring = add(clock, new THREE.TorusGeometry(0.19, 0.016, 14, 64), navy); ring.castShadow = true; const face = add(clock, cyl(0.19, 0.19, 0.012, 64), cream); face.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const k = add(clock, box(0.008, i % 3 ? 0.016 : 0.032, 0.004, 0.001), navy, Math.sin(i * Math.PI / 6) * 0.158, Math.cos(i * Math.PI / 6) * 0.158, 0.009, false); k.rotation.z = -i * Math.PI / 6; }
  const hand = (w: number, l: number, m: THREE.Material, z: number) => { const g = new THREE.Group(); add(g, box(w, l, 0.004, 0.001), m, 0, l * 0.42, z, false); clock.add(g); return g; };
  const hh = hand(0.014, 0.1, navy, 0.013), mh = hand(0.01, 0.145, navy, 0.017), sh = hand(0.004, 0.16, clay, 0.021);

  const me = new Character(a); me.root.position.set(0, 0, 0); set.add(me.root); let yaw = DESK; const swivel = new Spring(DESK, 1.05, 0.68), arm = new Spring(0, 1.7, 0.62), gaze = new Spring(0.4, 1.35, 0.78), lean = new Spring(0, 0.9, 0.7), bob = new Spring(0, 3.2, 0.35);

  const day = sun('#ffe2b0', 3.6, [-3.4, 3.7, 3.1], [0.0, 1.0, -0.3], 2.5, 2048); scene.add(day, day.target);
  const sky = new THREE.HemisphereLight('#fff4e0', '#c98e5a', 0.9); scene.add(sky);
  // venetian blind, out of frame: its only job is the light it lets through
  const blind = new THREE.Group(), slat = new THREE.BoxGeometry(3.4, 0.058, 0.012), bm = new THREE.MeshBasicMaterial();
  for (let i = 0; i < 17; i++) add(blind, slat, bm, 0, i * 0.125, 0); for (const x of [-0.85, 0.05, 0.95]) add(blind, new THREE.BoxGeometry(0.05, 2.2, 0.012), bm, x, 1, 0);
  scene.add(blind);

  // dust drifting through the sunbeams
  const DN = 70, dp = new Float32Array(DN * 3), ds = new Float32Array(DN); for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - 0.5) * 3.4; dp[i * 3 + 1] = 0.5 + Math.random() * 1.7; dp[i * 3 + 2] = -0.9 + Math.random() * 1.9; ds[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('seed', new THREE.BufferAttribute(ds, 1));
  const dm = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 1 }, uP: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT, uP; attribute float seed; varying float vA; void main() { vec3 p = position; float a = seed * 6.283; p.x += sin(uT * 0.11 + a) * 0.22; p.y += mod(uT * 0.016 * (0.4 + seed) + seed, 1.0) * 0.5 - 0.25 + sin(uT * 0.3 + a * 3.0) * 0.03; p.z += cos(uT * 0.09 + a) * 0.16; vA = (0.35 + 0.65 * sin(uT * (0.4 + seed) + a)) ; vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = uP * (9.0 + seed * 12.0) / -m.z; }',
    fragmentShader: 'uniform float uA; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * smoothstep(0.5, 0.0, d) * max(0.0, vA) * 0.42 * uA, 1.0); }' });
  const dust = new THREE.Points(dg, dm); dust.frustumCulled = false; scene.add(dust);
  const pointer = new THREE.Vector2(), look = new THREE.Vector2(), ray = new THREE.Raycaster(); let shot = reduced ? 1 : 0, shotOn = false, beat = 0, flow = 0, seen = 0, waveT = -1, waveAmt = 0, n = 0, aspect = 1.5;
  const lampHit = new THREE.Mesh(new THREE.SphereGeometry(0.24), new THREE.MeshBasicMaterial({ visible: false })); lampHit.position.set(-0.04, 0.34, 0); lamp.add(lampHit);
  const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1, 0.4), new THREE.MeshBasicMaterial({ visible: false })); bodyHit.position.set(0, 1.1, 0.05); set.add(bodyHit);
  const lamps = (on: boolean) => { spot.visible = halo.visible = glow.visible = on; }; // unlit lamps still cost every pixel, so they leave the scene by day
  const light = (v: number) => {
    n = v; wall.color.copy(wallDay).lerp(wallNight, v); day.intensity = 3.6 * (1 - v) + 0.25 * v; day.color.set('#ffe2b0').lerp(new THREE.Color('#8fb0ff'), v);
    sky.intensity = 0.9 - v * 0.55; sky.color.set('#fff4e0').lerp(new THREE.Color('#6f86d6'), v); sky.groundColor.set('#c98e5a').lerp(new THREE.Color('#232b52'), v);
    scene.environmentIntensity = 0.4 - v * 0.28; spot.intensity = v * 7; bulbM.emissiveIntensity = v * 5; glow.intensity = v * 0.32; self.dim = 1 - v * 0.62; signM.emissiveIntensity = v * 1.15; halo.intensity = v * 2.2; lamps(v > 0.001); dm.uniforms.uA.value = 1 - v * 0.75;
  };
  const cam = new THREE.Vector3(), aim = new THREE.Vector3();
  let moveT = -9, now = 0; addEventListener('pointermove', () => { moveT = now; }, { passive: true }); const ox = (r: number) => r < 1 ? 0 : 0.3, close = new THREE.Vector3();
  const self: Hero = {
    el, scene, camera, pointer, night: false,
    async warm(r) { lamps(true); const p = r.compileAsync(scene, camera); lamps(n > 0.001); await p; },
    toggle() { self.night = !self.night; const o = { v: n }; gsap.to(o, { v: self.night ? 1 : 0, duration: reduced ? 0 : 1.1, ease: 'power2.inOut', onUpdate: () => light(o.v) }); },
    wave() { waveT = 0; },
    intro() { if (reduced) return; shotOn = true; gsap.to(paintOn, { value: 2, duration: 2.4, delay: 1.5, ease: 'sine.inOut' }); gsap.delayedCall(4.6, () => { if (waveT < 0) waveT = 0; }); },
    hit(x, y) { ray.setFromCamera(new THREE.Vector2(x, y), camera); const h = ray.intersectObjects([lampHit, bodyHit])[0]; return !h ? null : h.object === lampHit ? 'lamp' : 'jeevan'; },
    resize(r) {
      aspect = r; camera.aspect = r; const tall = r < 1; pulls.visible = !tall; close.set(...(tall ? [0.3, 1.46, 1.5] as V3 : [0.2, 1.2, 1.0] as V3));
      if (tall) { set.position.x = 0.03; name.position.set(0.02, 2.0, -1.145); name.scale.setScalar(Math.min(1.12, 1.9 * r)); clock.position.set(-0.46, 1.5, -1.12); cam.set(0, 1.14, 5.4 + Math.max(0, 0.62 - r) * 4); aim.set(0, 1.1, 0); camera.fov = 27; blind.position.set(-2.95, 3.0, 1.35); }
      else { const s = Math.min(1, r / 1.6); set.position.x = 0.64 * s; name.position.set(-0.965 * s, 1.32, -1.145); name.scale.setScalar(1.98 * s); clock.position.set(0.56, 1.86, -1.12); cam.set(0.0, 1.22, 4.55); aim.set(0, 1.12, 0); camera.fov = 26; blind.position.set(-3.75, 2.15, 1.5); }
      blind.rotation.y = -0.75; halo.position.set(name.position.x, name.position.y + 0.1, -0.7); camera.updateProjectionMatrix();
    },
    update(t, dt, p) {
      now = t; dm.uniforms.uT.value = reduced ? 0 : t;
      look.x = damp(look.x, pointer.x, 5, dt); look.y = damp(look.y, pointer.y, 5, dt);
      if (waveT >= 0) { waveT += dt; if (waveT > 3.3) waveT = -1; } waveAmt = clamp(arm.to(waveT >= 0.34 && waveT < 2.85 ? 1 : 0, dt), 0, 1.06);
      // he swivels to greet you, then back to work
      const turnNow = waveT >= 0.12 && waveT < 3.05; yaw = swivel.to(turnNow ? -0.16 : DESK, dt); // head first, chair a beat later
      me.root.rotation.y = yaw; seat.rotation.y = yaw * 0.96; const back = smooth(1 - Math.abs(yaw - DESK) / 0.5), still = reduced ? 0 : 1;
      // typing: bursts and pauses, hands trading strokes, each finger landing on its own key
      const burst = smooth((Math.sin(t * 0.83) + Math.sin(t * 0.37 + 1.3) * 0.7 + 1.05) * 1.6) * back * still; flow = damp(flow, burst, 6, dt); const was = Math.floor(beat); beat += dt * (6.4 + Math.sin(t * 2.3) * 1.5) * flow;
      const rnd = (n: number) => { const q = Math.sin(n * 127.1 + 11.7) * 43758.5453; return q - Math.floor(q); }, taps = { L: [0, 0, 0, 0, 0], R: [0, 0, 0, 0, 0] }, hop = { L: 0, R: 0 }, row = { L: 0, R: 0 };
      for (let k = Math.floor(beat) - 1; k <= Math.floor(beat) + 1; k++) { const u = (beat - k + 0.35) / 1.15; if (u <= 0 || u >= 1) continue; const S = rnd(k) < (k % 2 ? 0.22 : 0.78) ? 'L' : 'R', f = rnd(k + 0.5) > 0.9 ? 4 : Math.floor(rnd(k + 0.3) * 3.99), e = Math.pow(Math.sin(u * Math.PI), 1.6) * flow; taps[S][f] = Math.max(taps[S][f], e); hop[S] += (rnd(k + 0.7) - 0.5) * e; row[S] += (rnd(k + 0.9) - 0.5) * e;
        if (e > 0.75) { const c = f === 4 ? 6 : S === 'L' ? 4 - f : 8 + f, rr = f === 4 ? 4 : 1 + Math.floor(rnd(k + 0.9) * 2.99); down[rr * COLS + c] = 1; } }
      let moved = false; for (let i = 0; i < down.length; i++) if (down[i] > 0.01) { down[i] *= Math.exp(-dt * 14); const k = keyAt(i % COLS, (i / COLS) | 0); keys.setMatrixAt(i, km.makeTranslation(k.x, k.y - down[i] * 0.0022, k.z)); moved = true; } if (moved) keys.instanceMatrix.needsUpdate = true;
      if (shot < 0.8 && Math.floor(beat) > was) type(++typed);
      // attention drifts between the screen and whoever is visiting
      const meet = waveT >= 0 || (t % 10 > 5.4) || t - moveT < 2.4; seen = clamp(gaze.to(meet ? 1 : 0.46, dt), 0.3, 1.06); const back2 = lean.to(meet ? 1 : 0, dt); const turned = -yaw * seen, gx = (look.x - ox(aspect)) * 0.3 * seen;
      const b = reduced ? 0 : Math.sin(t * 1.5), strike = Math.max(...taps.L, ...taps.R), nod = bob.to(strike, dt) * 0.011, sway = reduced ? 0 : Math.sin(t * 0.61) * 0.6 + Math.sin(t * 0.37) * 0.4, shift = (hop.R + hop.L) * 0.03;
      const pose: Pose = { ...SIT, hipsRot: [0, 0, sway * 0.012], spine: [0.085 * back + 0.02 - back2 * 0.05 + b * 0.007, shift, sway * 0.014], chest: [0.055 * back - back2 * 0.03 + b * 0.013 + nod * 0.3, turned * 0.17 - swivel.v * 0.05, -sway * 0.02], neck: [0.015 - back2 * 0.02, turned * 0.33 + gx * 0.4 + swivel.v * 0.05, -sway * 0.008], head: [0.13 * (1 - seen) + 0.01 - look.y * 0.12 * seen + nod, turned * 0.43 + gx * 0.6 + swivel.v * 0.06, -gx * 0.1 - turned * 0.05 * seen + sway * 0.014] };
      const co = Math.cos(DESK - yaw), n = Math.sin(DESK - yaw);
      for (const S of ['L', 'R'] as const) { const x = S === 'L' ? 1 : -1, T = taps[S], press = Math.max(...T);
        const X = x * 0.082 + hop[S] * 0.022, Z = REACH - 0.098 + row[S] * 0.016, at: V3 = [X * co + Z * n, 0.783 - press * 0.0035 + Math.abs(hop[S]) * 0.005, -X * n + Z * co];
        [pose[`arm${S}`], pose[`fore${S}`]] = me.reach(pose, 'arm', S, at, [x * 0.75, -0.8, -0.25]);
        const fx = -x * 0.16 + hop[S] * 0.12; pose[`grip${S}`] = [fx * co + n, -0.16 - press * 0.03, -fx * n + co, x * 0.12, -1, -0.1, 1];
        pose[`fing${S}`] = [0.58 + T[0] * 0.34, 0.64 + T[1] * 0.34, 0.6 + T[2] * 0.34, 0.5 + T[3] * 0.34, 0.5 + T[4] * 0.5, 0.35]; }
      const hello: Pose = { ...pose, ...wavePose(t, yaw) }; if (waveAmt > 0.001) { // the other hand settles on the desk
        const wx = 0.17, wz = 0.315, cy = Math.cos(yaw), sy = Math.sin(yaw); [hello.armL, hello.foreL] = me.reach(pose, 'arm', 'L', [wx * cy - wz * sy, 0.758, wx * sy + wz * cy], [0.8, -0.7, -0.3]);
        hello.gripL = [-0.8, -0.1, 0.5, 0.05, -1, 0.05, 1]; hello.fingL = [0.3, 0.32, 0.36, 0.4, 0.5, 0.4]; }
      me.apply(mixPose(pose, hello, waveAmt)); me.mood = waveAmt * 0.85 + (meet ? 0.16 : 0); me.joy = waveT >= 0 ? 1 : meet ? 0.55 : 0;
      me.gazeTarget.set(seen > 0.5 ? clamp((look.x - ox(aspect)) * 0.7 - yaw * 0.12, -1, 1) : -0.1, seen > 0.5 ? look.y * 0.8 : -0.85); me.live(t, dt);
      // opening shot: close on the keys, then one long move back to the whole room
      if (shotOn && shot < 1) shot = Math.min(1, shot + dt / 3.4); const z = shot < 1 ? (shot < 0.12 ? 0 : (() => { const q = (shot - 0.12) / 0.88; return q * q * q * (q * (q * 6 - 15) + 10); })()) : 1;
      const px = cam.x + look.x * 0.16, py = cam.y + look.y * 0.07 + p * 0.5, pz = cam.z - p * 0.5;
      if (z >= 1) { if (shotOn) { shotOn = false; el.parentElement!.classList.remove('filming'); } camera.position.set(px, py, pz); camera.lookAt(aim.x + look.x * 0.03, aim.y + p * 0.12, 0); }
      else { el.parentElement!.classList.toggle('filming', z < 0.5); const sx = set.position.x, lift = Math.sin(z * Math.PI) * 0.1; camera.position.set(sx + close.x + (px - sx - close.x) * z, close.y + (py - close.y) * z + lift, close.z + (pz - close.z) * z); const e = Math.pow(z, 0.8); camera.lookAt(sx - 0.36 + (aim.x - sx + 0.36) * e, 0.82 + (aim.y - 0.82) * e, 0.17 * (1 - e)); }
      steam.forEach((s, i) => { const k = (t * 0.28 + i / 5) % 1; s.position.set(Math.sin(k * 5 + i) * 0.014, 0.1 + k * 0.2, 0); s.scale.setScalar(0.04 + k * 0.07); s.material.opacity = reduced ? 0 : Math.sin(k * Math.PI) * 0.45; });
      leaves.forEach((l, i) => { l.parent!.rotation.z = reduced ? 0 : Math.sin(t * 0.8 + i) * 0.02; });
      const c = hyd(); hh.rotation.z = -(c.h % 12 + c.m / 60) * Math.PI / 6; mh.rotation.z = -(c.m + c.s / 60) * Math.PI / 30; sh.rotation.z = -c.s * Math.PI / 30;
    },
  };
  light(0); return self;
}
