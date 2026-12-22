import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildLocks } from './hair';
import { FINGER_BONES, poseFingers, rigHand } from './hands';

/** Untextured things carry a white pixel, so they run on the same program as textured ones. */
export const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.colorSpace = THREE.SRGBColorSpace; white.needsUpdate = true;
type Part = { name: string; bone?: string; local: boolean; nv: number; ni: number; u32: boolean; min: number[]; size: number[]; pos: number[]; nor: number[]; col: number[]; si?: number[]; sw?: number[]; idx: number[] };
type V3 = [number, number, number];
interface Header { joints: Record<string, V3>; bones: Record<string, number>; parts: Part[] }

export const HEAD_SCALE = 1;

/** Face and cloth life, shared by every instance's painted materials. */
export interface Life { gaze: { value: THREE.Vector2 }; blink: { value: number }; brow: { value: number }; smile: { value: number }; dim: { value: number }; soft: { value: number } }
type Kind = 'plain' | 'head' | 'hair' | 'cloth' | 'jacket' | 'shirt';
export interface Maps { body: THREE.Texture; head: THREE.Texture; hair: THREE.Texture; mask: THREE.Texture }

/**
 * Materials take their colour from the original character render, projected from the front in the
 * sculpt's rest pose, so painted detail stays glued to the mesh while it bends. Surfaces that face
 * away fall back to matching flat tones. Vertex alpha carries baked ambient occlusion.
 */
export function paint(mat: THREE.MeshStandardMaterial, kind: Kind, o: { sheen?: string; power?: number; ao?: string; maps?: Maps; life?: Life; offset?: THREE.Vector3; unlit?: number; dye?: boolean } = {}) {
  const power = o.power ?? 2.6, head = kind === 'head' || kind === 'hair', painted = kind !== 'plain';
  const group = kind === 'cloth' || kind === 'jacket' || kind === 'shirt' ? 'cloth' : kind; // one program per group: every extra program is a wait on a first visit
  mat.clippingPlanes = [OPEN]; mat.fog = false; mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSheen: { value: new THREE.Color(o.sheen ?? '#1b2438') }, uAoTint: { value: new THREE.Color(o.ao ?? '#6f7fa8') }, uUnlit: { value: painted ? o.unlit ?? 0.3 : 0 }, uPower: { value: power }, uKind: { value: kind === 'shirt' ? 2 : kind === 'jacket' ? 1 : 0 } });
    if (painted) Object.assign(s.uniforms, { uPaint: { value: kind === 'head' ? o.maps!.head : kind === 'hair' ? o.maps!.hair : o.maps!.body }, uMask: { value: o.maps!.mask }, uOff: { value: o.offset ?? new THREE.Vector3() }, uGaze: o.life!.gaze, uBlink: o.life!.blink, uBrow: o.life!.brow, uSmile: o.life!.smile, uDim: o.life!.dim, uSoft: o.life!.soft, uDye: { value: new THREE.Vector3(1, 1, 1) } });
    if (o.dye) { const to = mat.color, from = new THREE.Color('#587194'); (s.uniforms.uDye.value as THREE.Vector3).set(to.r / from.r, to.g / from.g, to.b / from.b); } // the render's grey-blue, dyed to the suit in the photographs
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN; uniform vec3 uOff;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position${painted ? ' + uOff' : ''}; vRestN = normal;`);
    const rect = head ? 'vec4(-0.14, 1.365, 0.28, 0.38)' : 'vec4(-0.525, -0.005, 1.05, 1.74)';
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uSheen; uniform vec3 uAoTint; uniform float uUnlit, uPower, uKind; varying vec3 vRest; varying vec3 vRestN; vec3 painted = vec3(0.0);
        ${painted ? `uniform sampler2D uPaint, uMask; uniform vec3 uDye; uniform vec2 uGaze; uniform float uBlink, uBrow, uSmile, uDim, uSoft;
        vec2 toUv(vec2 p) { vec4 r = ${rect}; return (p - r.xy) / r.zw; }` : ''}`)
      .replace('#include <color_fragment>', `
        float bakedAO = 1.0;
        #ifdef USE_COLOR_ALPHA
          ${painted ? '' : 'diffuseColor.rgb *= vColor.rgb * 1.1;'} bakedAO = vColor.a;
        #endif
        ${kind === 'head' ? `
          vec2 p = vRest.xy; float lid = 0.0; float lash = 0.0;
          p.y -= uBrow * 0.0035 * smoothstep(1.566, 1.578, p.y) * smoothstep(1.612, 1.592, p.y);
          { float mx = abs(p.x), my = p.y - (1.4795 + 4.2 * mx * mx); float reach_ = smoothstep(0.03, 0.006, abs(my)) * smoothstep(0.075, 0.045, mx); p.y -= uSmile * 0.0052 * reach_ * smoothstep(0.008, 0.046, mx); p.x *= 1.0 - uSmile * 0.055 * reach_; } // the smile widens and lifts at its corners
          float side = sign(p.x); vec2 e = p - vec2(side * 0.0425, 1.5566); e.y += e.x * e.x * 6.0;
          float hTop = 0.0092, hBot = 0.0084;
          float al = length(vec2(e.x / 0.0186, e.y / (e.y > 0.0 ? hTop : hBot)));
          if (al < 1.25 && vRest.z > 0.04) {
            float inside = smoothstep(1.0, 0.45, al);
            float edge = hTop * sqrt(max(0.0, 1.0 - pow(e.x / 0.0186, 2.0)));
            float line = mix(edge, -hBot * sqrt(max(0.0, 1.0 - pow(e.x / 0.0186, 2.0))) * 0.8, uBlink);
            if (uBlink > 0.01 && al < 1.04) { lid = smoothstep(line - 0.0006, line + 0.0006, e.y); lash = smoothstep(0.0016, 0.0004, abs(e.y - line)) * min(1.0, uBlink * 4.0); }
            p -= uGaze * vec2(0.0052, 0.0022) * inside;
          }
          painted = texture2D(uPaint, toUv(p)).rgb;
          vec3 lidC = texture2D(uPaint, toUv(vec2(vRest.x, 1.5566 + 0.0145 - e.x * e.x * 6.0))).rgb;
          painted = mix(painted, lidC * 0.94, lid); painted = mix(painted, vec3(0.018, 0.009, 0.006), lash);
          float back = max(max(smoothstep(0.6, 0.22, vRestN.z) * smoothstep(0.068, 0.088, abs(vRest.x) + 0.5 * max(0.0, 1.545 - vRest.y)) * smoothstep(0.104, 0.096, abs(vRest.x)), smoothstep(0.1, -0.1, vRestN.z)), smoothstep(0.0, -0.03, vRest.z) * smoothstep(0.095, 0.085, abs(vRest.x)));
          back = max(back, smoothstep(1.422, 1.41, vRest.y)); // neck: one plain skin
          painted = mix(painted, diffuseColor.rgb, back);` : ''}
        ${kind === 'hair' ? `
          vec2 hu = toUv(vRest.xy); float m = texture2D(uMask, hu).r; float front = smoothstep(0.0, 0.035, vRest.z);
          float inFace = smoothstep(0.004, 0.02, vRest.z) * smoothstep(1.668, 1.655, vRest.y) * smoothstep(0.0965, 0.0925, abs(vRest.x) + smoothstep(1.59, 1.625, vRest.y) * 0.017);
          diffuseColor.a = mix(1.0, smoothstep(0.1, 0.42, m), inFace); if (uSoft > 0.5) { if (diffuseColor.a < 0.5) discard; diffuseColor.a = 1.0; } else if (diffuseColor.a < 0.02) discard; // painted hairline, feathered by coverage
          painted = mix(diffuseColor.rgb, texture2D(uPaint, hu).rgb, front);` : ''}
        ${group === 'cloth' ? `if (uKind > 1.5) {
          vec2 gk = vRest.xy * 250.0; vec2 gw = max(fwidth(gk), vec2(0.001)); vec2 gs = smoothstep(0.5 - gw, vec2(0.5), abs(fract(gk) - 0.5) * 2.0);
          gs = mix(gs, vec2(0.5), clamp(gw * 1.6 - 0.35, 0.0, 1.0)); painted = diffuseColor.rgb * mix(vec3(1.08), vec3(0.80, 0.86, 1.0), (gs.x + gs.y) * 0.5); // woven gingham, fading before it can shimmer
          } else {
          painted = texture2D(uPaint, toUv(vRest.xy)).rgb;
          float flat_ = max(smoothstep(0.0, 0.05, painted.r - painted.b), smoothstep(0.5, 0.2, abs(vRestN.z))); if (vRest.y > 0.8) flat_ = max(flat_, 0.85 * smoothstep(0.2, 0.235, abs(vRest.x))); // skin bleed, grazing angles
          if (uKind > 0.5) { flat_ = max(flat_, smoothstep(0.02, -0.03, vRest.z) * smoothstep(0.215, 0.17, abs(vRest.x)) * smoothstep(0.35, -0.2, vRestN.z)); flat_ = max(flat_, smoothstep(1.345, 1.36, vRest.y) * smoothstep(0.118, 0.1, length(vRest.xz + vec2(0.0, 0.012)))); } // collar lining: the picture shows shirt there
          painted = mix(painted * uDye, diffuseColor.rgb, flat_); }` : ''}
        ${painted ? 'diffuseColor.rgb = painted;' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${kind === 'hair' ? 'roughnessFactor = mix(max(roughnessFactor, 0.66), 0.95, smoothstep(0.0, 0.035, vRest.z));' : ''}`)
      .replace('#include <aomap_fragment>', `
        float aoV = smoothstep(0.0, 0.85, bakedAO);
        vec3 aoC = mix(uAoTint * uAoTint * 0.55, vec3(1.0), aoV);
        reflectedLight.indirectDiffuse *= aoC;
        reflectedLight.directDiffuse *= mix(vec3(1.0), aoC, 0.45);
        reflectedLight.indirectSpecular *= aoV;
        float fr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), uPower);
        reflectedLight.indirectDiffuse += uSheen * fr * aoV;
        reflectedLight.directDiffuse *= 1.0 - uUnlit; reflectedLight.indirectDiffuse *= 1.0 - uUnlit;
        ${painted ? 'totalEmissiveRadiance += painted * uUnlit * uDim * mix(0.6, 1.0, aoV);' : ''}`);
  };
  mat.customProgramCacheKey = () => `paint-${group}`;
  return mat;
}

const OPEN = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3); // cuts nothing: it lets the half-built figure in About share these programs
const tex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
};

function materials(maps: Maps, life: Life, head: THREE.Vector3) {
  const strands = tex(256, 64, (c) => { // combed strand grooves, long in v
    c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 64); let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 220; i++) { const g = Math.round(R() * 255); c.fillStyle = `rgba(${g},${g},${g},.55)`; c.fillRect(R() * 256, 0, 1 + R() * 2.4, 64); }
  }); strands.colorSpace = THREE.NoColorSpace;
  const weave = tex(64, 64, (c) => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = 128 + (((x + y) >> 1) % 3 ? 14 : -26) + ((x * 7 + y * 13) % 9) - 4; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, y, 1, 1); } }); weave.colorSpace = THREE.NoColorSpace;
  const M = (color: string, roughness: number, x: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, vertexColors: true, ...x });
  const P = { maps, life }, warm = { sheen: '#3a1c10', power: 2.2, ao: '#b05a3c' };
  return {
    face: paint(M('#cc8557', 0.6), 'head', { ...P, ...warm, unlit: 0.26 }),
    skin: paint(M('#cc8557', 0.6), 'plain', warm),
    hair: paint(M('#231f1c', 0.62, { bumpMap: strands, bumpScale: 0.16, alphaToCoverage: true }), 'hair', { ...P, sheen: '#101116', power: 3, ao: '#777780', unlit: 0.62 }),
    locks: paint(M('#231f1c', 0.5, { bumpMap: strands, bumpScale: 0.32, alphaToCoverage: true }), 'hair', { ...P, sheen: '#101116', power: 3, ao: '#777780', unlit: 0.62, offset: head }),
    jacket: paint(M('#4a74ac', 0.8, { bumpMap: weave, bumpScale: 0.35 }), 'jacket', { ...P, dye: true, sheen: '#1d2c44', unlit: 0.32 }),
    suit: paint(M('#4a74ac', 0.8, { bumpMap: weave, bumpScale: 0.35 }), 'cloth', { ...P, dye: true, sheen: '#1d2c44', unlit: 0.32 }),
    shirt: paint(M('#c9d0de', 0.8, { bumpMap: weave, bumpScale: 0 }), 'shirt', { ...P, ao: '#8296c8', unlit: 0.35 }),
    tie: paint(M('#1a2035', 0.6, { bumpMap: weave, bumpScale: 0 }), 'cloth', { ...P, unlit: 0.35 }),
    cuff: paint(M('#c9d0de', 0.8), 'plain', { ao: '#8296c8' }),
    shoe: paint(M('#1d2740', 0.32), 'plain', { sheen: '#27314d', power: 3 }),
    steel: new THREE.MeshStandardMaterial({ map: white, fog: false, color: '#d5dae2', roughness: 0.24, metalness: 0.85 }), glass: new THREE.MeshStandardMaterial({ map: white, fog: false, color: '#0c1020', roughness: 0.08, metalness: 0.2 }),
    under: new THREE.MeshBasicMaterial({ color: '#0d0b0a', side: THREE.BackSide }),
    dark: paint(M('#12151f', 0.6), 'plain', { sheen: '#10131c', power: 3 }),
  };
}
type Mats = ReturnType<typeof materials>;

export interface Assets { header: Header; geo: Record<string, THREE.BufferGeometry>; mats: Mats; life: Life; locks?: THREE.BufferGeometry }

declare const __MODELS__: string;
export async function loadCharacter(url: string): Promise<Assets> {
  const tl = new THREE.TextureLoader(), dir = url.slice(0, url.lastIndexOf('/') + 1);
  const pic = async (n: string, srgb = true) => { const t = await tl.loadAsync(`${dir}${n}?v=${__MODELS__}`); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
  const pics = Promise.all([pic('body.webp'), pic('head.webp'), pic('hair.webp'), pic('hair-mask.webp', false)]);
  const res = await fetch(`${url}?v=${__MODELS__}`); if (!res.ok || !res.body) throw new Error(`character ${res.status}`);
  const [buf] = await Promise.all([new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), MeshoptDecoder.ready]);
  const hl = new DataView(buf).getUint32(0, true);
  const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
  const geo: Assets['geo'] = {};
  const verts = ([o, l]: number[], n: number, size = 4) => { const t = new Uint8Array(n * size); MeshoptDecoder.decodeVertexBuffer(t, n, size, new Uint8Array(buf, base + o, l)); return t; };
  let pause = performance.now(); for (const p of header.parts) {
    const g = new THREE.BufferGeometry();
    const raw = new Uint16Array(verts(p.pos, p.nv, 8).buffer), pos = new Float32Array(p.nv * 3);
    for (let i = 0; i < p.nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p.min[k] + (raw[i * 4 + k] / 16383) * p.size[k];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(verts(p.nor, p.nv).buffer), 4), 3, 0, true));
    g.setAttribute('color', new THREE.BufferAttribute(verts(p.col, p.nv), 4, true));
    if (p.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(verts(p.si, p.nv), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(verts(p.sw!, p.nv), 4, true)); }
    if (p.name === 'hair') {
      const uv = new Float32Array(p.nv * 2);
      for (let i = 0; i < p.nv; i++) { uv[i * 2] = (pos[i * 3] + Math.sign(pos[i * 3]) * -pos[i * 3 + 2]) * 22; uv[i * 2 + 1] = pos[i * 3 + 1] * 3; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    } else if (p.name === 'jacket' || p.name === 'trousers') {
      const uv = new Float32Array(p.nv * 2), k = 22;
      for (let i = 0; i < p.nv; i++) { uv[i * 2] = pos[i * 3] * k; uv[i * 2 + 1] = pos[i * 3 + 1] * k; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    const iw = p.u32 ? 4 : 2, ib = new Uint8Array(p.ni * iw); MeshoptDecoder.decodeIndexBuffer(ib, p.ni, iw, new Uint8Array(buf, base + p.idx[0], p.idx[1]));
    g.setIndex(new THREE.BufferAttribute(p.u32 ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer), 1));
    if (p.name.startsWith('handOpen')) rigHand(g, p.name.endsWith('L') ? 1 : -1);
    geo[p.name] = g; if (performance.now() - pause > 12) { await new Promise((ok) => setTimeout(ok)); pause = performance.now(); } // let the page breathe
  }
  const [body, head, hair, mask] = await pics, life: Life = { gaze: { value: new THREE.Vector2() }, blink: { value: 0 }, brow: { value: 0 }, smile: { value: 0 }, dim: { value: 1 }, soft: { value: 0 } };
  return { header, geo, life, mats: materials({ body, head, hair, mask }, life, new THREE.Vector3(...header.joints.head)) };
}

const BONE_PARENT: Record<string, string | null> = {
  hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  upperArmL: 'chest', foreArmL: 'upperArmL', handL: 'foreArmL', upperArmR: 'chest', foreArmR: 'upperArmR', handR: 'foreArmR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};
export type BoneName = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | `${'upperArm' | 'foreArm' | 'hand' | 'thigh' | 'shin' | 'foot'}${'L' | 'R'}`;
const MAT: Record<string, keyof Mats> = { head: 'face', hair: 'hair', jacket: 'jacket', trousers: 'suit', shirt: 'shirt', tie: 'tie', cuff: 'cuff', shoe: 'shoe', sole: 'dark', laces: 'dark', handOpen: 'skin' };

/** Aim directions are expressed in body space, so poses read like stage directions. */
export interface Pose {
  hipsY?: number; hipsRot?: V3; spine?: V3; chest?: V3; neck?: V3; head?: V3;
  armL?: V3; foreL?: V3; armR?: V3; foreR?: V3; handL?: V3; handR?: V3;
  legL?: V3; shinL?: V3; legR?: V3; shinR?: V3; footL?: V3; footR?: V3;
  twistL?: number; twistR?: number; hipsX?: number;
  /** Hand aim in body space: finger direction, palm normal, weight. Without it the hand follows the forearm. */
  gripL?: number[]; gripR?: number[];
  /** Curl of index, middle, ring, little finger and thumb, then spread. */
  fingL?: number[]; fingR?: number[];
}

export class Character {
  root = new THREE.Group();
  bones = {} as Record<BoneName, THREE.Bone>;
  private rest: Record<string, THREE.Vector3> = {};
  private fingers = {} as Record<'L' | 'R', THREE.Bone[]>; private handQ = {} as Record<'L' | 'R', THREE.Quaternion>;
  meshes: THREE.Mesh[] = [];
  get life() { return this.a.life; }
  private blinkAt = 1.5; private blinkT = -1;
  private gaze = new THREE.Vector2(); gazeTarget = new THREE.Vector2();
  mood = 0; joy = 0; // brow lift, smile

  constructor(private a: Assets, matOverride?: (name: string, m: THREE.Material) => THREE.Material) {
    const { joints, bones } = a.header;
    const order = Object.keys(bones).sort((x, y) => bones[x] - bones[y]) as BoneName[];
    const jp = (n: string) => { const s = n.slice(-1), b = n.slice(0, -1); const side = (s === 'L' || s === 'R') && joints[b]; const j = side ? joints[b] : joints[n]; return new THREE.Vector3(side && s === 'R' ? -j[0] : j[0], j[1], j[2]); };
    const list = order.map((n) => { const b = new THREE.Bone(); b.name = n; this.bones[n] = b; this.rest[n] = jp(n); return b; });
    for (const n of order) { const p = BONE_PARENT[n]; this.bones[n].position.copy(this.rest[n]).sub(p ? this.rest[p] : new THREE.Vector3()); (p ? this.bones[p as BoneName] : this.root).add(this.bones[n]); }
    this.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list);
    for (const p of a.header.parts) {
      const base = p.name.replace(/[LR]$/, ''), key = MAT[base] ?? MAT[p.name];
      let m: THREE.Material = a.mats[key]; if (matOverride) m = matOverride(p.name, m);
      let mesh: THREE.Mesh;
      if (p.si) { const s = new THREE.SkinnedMesh(a.geo[p.name], m); s.bind(skeleton, new THREE.Matrix4()); s.frustumCulled = false; this.root.add(s); mesh = s; }
      else { mesh = new THREE.Mesh(a.geo[p.name], m); const bn = p.bone as BoneName; if (!p.local) mesh.position.copy(this.rest[bn]).negate(); else { const L = p.name.endsWith('L'); const S = L ? 'L' : 'R', sk = new THREE.SkinnedMesh(a.geo[p.name], m), fb = FINGER_BONES(L ? 1 : -1); mesh = sk; sk.frustumCulled = false; this.alignHand(sk, L ? 1 : -1); this.handQ[S] = sk.quaternion.clone().invert(); this.fingers[S] = fb; this.bones[bn].add(sk); sk.add(fb[0]); this.root.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(fb)); } if (!p.local) this.bones[bn].add(mesh); }
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.meshes.push(mesh);
      if (p.name === 'hair') { const under = matOverride ? matOverride('under', a.mats.under) : a.mats.under; if (!(under instanceof THREE.ShaderMaterial)) { const u = new THREE.Mesh(a.geo.hair, under); u.position.copy(mesh.position); this.bones.head.add(u); } } // the inside of the hair, so no daylight shows under the fringe
    }
    { // the steel watch from his photographs, on the left wrist
      const w = new THREE.Group(), put = (g: THREE.BufferGeometry, k: 'steel' | 'glass', x: number) => { const m = new THREE.Mesh(g, matOverride ? matOverride(k, a.mats[k]) : a.mats[k]); m.position.x = x; m.castShadow = m.receiveShadow = true; w.add(m); this.meshes.push(m); return m; };
      const band = put(new THREE.CylinderGeometry(0.0315, 0.0318, 0.013, 40, 1, true), 'steel', 0); band.scale.z = 1.06; put(new RoundedBoxGeometry(0.008, 0.029, 0.026, 3, 0.0035), 'steel', 0.0335); put(new RoundedBoxGeometry(0.0015, 0.022, 0.0195, 2, 0.0007), 'glass', 0.0376);
      w.position.y = -0.0285; this.bones.handL.children[0].add(w);
    }
    a.locks ??= buildLocks(this.rest.head);
    const lk = new THREE.Mesh(a.locks, matOverride ? matOverride('hair', a.mats.locks) : a.mats.locks); lk.castShadow = lk.receiveShadow = true; this.bones.head.add(lk); this.meshes.push(lk);
    this.bones.head.scale.setScalar(HEAD_SCALE); this.bones.head.position.y += 0.011; // a touch more neck
  }

  private alignHand(m: THREE.Mesh, side: number) {
    const j = this.a.header.joints, d = new THREE.Vector3(...j.hand).sub(new THREE.Vector3(...j.foreArm)).normalize(); d.x *= side;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); m.scale.setScalar(1.08);
    m.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * -0.35));
  }

  private static q = new THREE.Quaternion(); private static q2 = new THREE.Quaternion(); private static v = new THREE.Vector3(); private static d = new THREE.Vector3(); private static e = new THREE.Euler();
  /** Rotate `bone` so its rest direction toward `child` points along `dir` (body space). */
  private aim(bone: BoneName, child: BoneName, dir: V3, parentQ: THREE.Quaternion, twist = 0) {
    const C = Character; C.v.copy(this.rest[child]).sub(this.rest[bone]).normalize(); C.d.set(...dir).normalize();
    const w = new THREE.Quaternion().setFromUnitVectors(C.v, C.d);
    if (twist) w.premultiply(C.q2.setFromAxisAngle(C.d, twist));
    this.bones[bone].quaternion.copy(C.q.copy(parentQ).invert().multiply(w));
    return w;
  }
  /** Two-bone reach: limb directions that put the wrist (or ankle) on `target`, body space, bending toward `pole`. */
  reach(p: Pose, limb: 'arm' | 'leg', side: 'L' | 'R', target: V3, pole: V3): [V3, V3] {
    const R = this.rest, [a, b, c] = limb === 'arm' ? [`upperArm${side}`, `foreArm${side}`, `hand${side}`] : [`thigh${side}`, `shin${side}`, `foot${side}`];
    const e = new THREE.Euler(), q = new THREE.Quaternion(), w = new THREE.Quaternion(), o = new THREE.Vector3(p.hipsX ?? 0, R.hips.y + (p.hipsY ?? 0), R.hips.z); let from = 'hips';
    const turn = (r?: V3) => w.multiply(q.setFromEuler(e.set(...(r ?? [0, 0, 0])))), go = (n: string) => { o.add(R[n].clone().sub(R[from]).applyQuaternion(w)); from = n; };
    turn(p.hipsRot); if (limb === 'arm') { go('spine'); turn(p.spine); go('chest'); turn(p.chest); } go(a);
    const l1 = R[b].distanceTo(R[a]), l2 = R[c].distanceTo(R[b]), to = new THREE.Vector3(...target).sub(o), d = Math.min(Math.max(to.length(), 0.08), l1 + l2 - 0.0015); to.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = new THREE.Vector3(...pole); n.addScaledVector(to, -n.dot(to)).normalize();
    const u = to.clone().multiplyScalar(x).addScaledVector(n, h), f = to.multiplyScalar(d).sub(u); return [u.toArray() as V3, f.toArray() as V3];
  }
  private static m = new THREE.Matrix4(); private static F = new THREE.Vector3(); private static N = new THREE.Vector3(); private static Z = new THREE.Vector3();
  apply(p: Pose) {
    const b = this.bones, E = (n: BoneName, r?: V3) => b[n].quaternion.setFromEuler(Character.e.set(...(r ?? [0, 0, 0])));
    b.hips.position.x = p.hipsX ?? 0; b.hips.position.y = this.rest.hips.y + (p.hipsY ?? 0);
    E('hips', p.hipsRot); E('spine', p.spine); E('chest', p.chest); E('neck', p.neck); E('head', p.head);
    const qH = b.hips.quaternion.clone(), qC = qH.clone().multiply(b.spine.quaternion).multiply(b.chest.quaternion);
    for (const s of ['L', 'R'] as const) {
      const x = s === 'L' ? 1 : -1;
      const wa = this.aim(`upperArm${s}`, `foreArm${s}`, p[`arm${s}`] ?? [0.2 * x, -1, 0], qC);
      const wf = this.aim(`foreArm${s}`, `hand${s}`, p[`fore${s}`] ?? [0.12 * x, -1, 0.18], wa, p[`twist${s}`] ?? 0);
      E(`hand${s}`, p[`hand${s}`]); const g = p[`grip${s}`], C = Character;
      if (g && g[6] > 0) {
        C.F.set(g[0], g[1], g[2]).normalize(); C.N.set(g[3], g[4], g[5]); C.N.addScaledVector(C.F, -C.N.dot(C.F)).normalize();
        const X = C.N.multiplyScalar(-x), Y = C.F.negate(); C.Z.crossVectors(X, Y); C.q.setFromRotationMatrix(C.m.makeBasis(X, Y, C.Z)).multiply(this.handQ[s]).premultiply(C.q2.copy(wf).invert());
        b[`hand${s}`].quaternion.slerp(C.q, g[6]);
      }
      poseFingers(this.fingers[s], x, p[`fing${s}`] ?? DEF.fingL);
      const wt = this.aim(`thigh${s}`, `shin${s}`, p[`leg${s}`] ?? [0.06 * x, -1, 0], qH);
      const ws = this.aim(`shin${s}`, `foot${s}`, p[`shin${s}`] ?? [0.04 * x, -1, 0], wt);
      b[`foot${s}`].quaternion.copy(ws.clone().invert().multiply(Character.q.setFromEuler(Character.e.set(...(p[`foot${s}`] ?? [0, 0, 0])))));
    }
  }
  /** Blinks, gaze and brow life. Call every frame. */
  live(t: number, dt: number) {
    const L = this.a.life; this.gaze.lerp(this.gazeTarget, 1 - Math.exp(-dt * 10)); L.gaze.value.copy(this.gaze);
    if (this.blinkT < 0 && t > this.blinkAt) this.blinkT = 0;
    let c = 0;
    if (this.blinkT >= 0) { this.blinkT += dt / 0.2; c = Math.sin(Math.min(1, this.blinkT) * Math.PI); if (this.blinkT >= 1) { this.blinkT = -1; this.blinkAt = t + 1.8 + Math.random() * 3.6; } }
    L.smile.value += (this.joy - L.smile.value) * (1 - Math.exp(-dt * 6)); c = Math.max(c, L.smile.value * 0.16); // a real smile reaches the eyes
    L.blink.value = c; L.brow.value += (this.mood - L.brow.value) * (1 - Math.exp(-dt * 8));
  }
}
export const mixPose = (a: Pose, b: Pose, t: number): Pose => {
  if (t <= 0) return a; if (t >= 1) return b;
  const o: Record<string, unknown> = {}, A = a as Record<string, number | V3 | undefined>, B = b as Record<string, number | V3 | undefined>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = A[k], y = B[k];
    if (k.startsWith('grip')) { const u = (x ?? y) as unknown as number[], v = (y ?? x) as unknown as number[], wu = x ? u[6] : 0, wv = y ? v[6] : 0; o[k] = u.map((q, i) => i === 6 ? wu + (wv - wu) * t : q + (v[i] - q) * t); continue; }
    if (Array.isArray(x) || Array.isArray(y)) { const u = (x ?? DEF[k] ?? [0, 0, 0]) as V3, v = (y ?? DEF[k] ?? [0, 0, 0]) as V3; o[k] = u.map((q, i) => q + (v[i] - q) * t); }
    else o[k] = ((x as number) ?? 0) * (1 - t) + ((y as number) ?? 0) * t;
  }
  return o as Pose;
};
const DEF: Record<string, number[]> = { fingL: [0.36, 0.4, 0.44, 0.48, 0.75, 0.15], fingR: [0.36, 0.4, 0.44, 0.48, 0.75, 0.15], armL: [0.2, -1, 0], armR: [-0.2, -1, 0], foreL: [0.12, -1, 0.18], foreR: [-0.12, -1, 0.18], legL: [0.06, -1, 0], legR: [-0.06, -1, 0], shinL: [0.04, -1, 0], shinR: [-0.04, -1, 0] };
