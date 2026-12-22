import * as THREE from 'three';
import type Lenis from 'lenis';
import { loadCharacter } from './character';
import { about, type About } from './scenes/about'; import { career, type Career } from './scenes/career'; import { contact, type Contact } from './scenes/contact'; import { hero } from './scenes/hero';
import { clamp, type Stage } from './scenes/kit';

declare const __MODELS__: string;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
interface Page { lenis: Lenis | null; win: HTMLDialogElement; showJob(i: number): void; planLi: Element[]; onLive(): boolean }
const nap = (ms = 0) => new Promise<void>((ok) => setTimeout(ok, ms));
/** Reflections of a soft studio room, prepared ahead of time (tools/bake.html) so visitors do not have to compute them. */
async function studio() {
  const res = await fetch(`/models/env.mz?v=${__MODELS__}`); if (!res.ok || !res.body) throw new Error(`light ${res.status}`);
  const px = new Uint32Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), faces = Array.from({ length: 6 }, () => ({ width: 64, height: 64, format: THREE.RGBAFormat, mipmaps: [] as { data: Uint16Array; width: number; height: number }[] })); let at = 0;
  for (let w = 64; w > 4; w >>= 1) for (const f of faces) { const data = new Uint16Array(w * w * 4); for (let i = 0; i < w * w; i++) { const v = px[at++], k = 2 ** ((v >>> 27) - 24), H = THREE.DataUtils.toHalfFloat; data[i * 4] = H((v & 511) * k); data[i * 4 + 1] = H(((v >>> 9) & 511) * k); data[i * 4 + 2] = H(((v >>> 18) & 511) * k); data[i * 4 + 3] = 15360; } f.mipmaps.push({ data, width: w, height: w }); }
  const t = new THREE.CompressedCubeTexture(faces as never, THREE.RGBAFormat as never, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return Object.assign(t, { isPMREMTexture: true }) as THREE.Texture; // "compressed" is the one path in three that takes ready-made sizes for every face
}
export async function world({ lenis, win, showJob, planLi, onLive }: Page) {
  
  const canvas = $<HTMLCanvasElement>('#gl'), r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, powerPreference: 'high-performance' });
  r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.localClippingEnabled = true;
  const [a, env] = await Promise.all([loadCharacter('/models/jeevan.mz'), studio(), document.fonts.load('800 100px "Gabarito Variable"')]);
  performance.mark('assets'); await nap();
  const H = await hero(a, $('#s-hero'), env), all: Stage[] = [H]; let A: About | undefined, K: Career | undefined, T: Contact | undefined; performance.mark('hero'); await nap();
  const built = (st: Stage) => { const b = st.el.getBoundingClientRect(); st.resize(b.width / Math.max(1, b.height)); };
  // the other rooms are built once the opening shot is done, or the moment you scroll towards one
  const queue: { el: HTMLElement; make(): Stage; st?: Stage }[] = [
    { el: $('#s-about'), make: () => (A = about(a, $('#s-about'), env)) }, { el: $('#s-career'), make: () => (K = career(a, $('#s-career'), env)) }, { el: $('#s-contact'), make: () => (T = contact(a, $('#s-contact'), env)) }];
  const raise = async (q: (typeof queue)[number]) => { if (q.st) return; const t0 = performance.now(); q.st = q.make(); built(q.st); performance.measure('build ' + q.el.id, { start: t0 }); await prime(q.st); all.push(q.st); };
  // Everything is drawn into this buffer, then copied to the page: edge smoothing can be matched to the graphics chip, which a canvas cannot do.
  const film = new THREE.WebGLRenderTarget(1, 1, { samples: 0, resolveDepthBuffer: false, stencilBuffer: false, colorSpace: THREE.SRGBColorSpace }); film.texture.internalFormat = 'RGBA8'; film.texture.minFilter = film.texture.magFilter = THREE.LinearFilter; film.texture.generateMipmaps = false;
  Object.assign(film, { isXRRenderTarget: true }); // asks three for finished, tone-mapped colour
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const copyM = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: film.texture }, fx: { value: 1 } }, vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D t; uniform float fx; out vec4 o; float L(vec4 c) { return dot(c.rgb, vec3(0.299, 0.587, 0.114)) + c.a * 0.1; }
      void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 m = texelFetch(t, p, 0); o = m; if (fx < 0.5) return; // edge-directed smoothing, only where there is an edge
        vec2 s = 1.0 / vec2(textureSize(t, 0)), u = gl_FragCoord.xy * s; float a = L(texture(t, u + vec2(-0.5, 0.5) * s * 2.0)), b = L(texture(t, u + s)), c = L(texture(t, u - s)), d = L(texture(t, u + vec2(1.0, -1.0) * s)), e = L(m);
        float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d))); if (hi - lo < max(0.03, hi * 0.1)) return;
        vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = max((a + b + c + d) * 0.03125, 0.0078125); g = clamp(g / (min(abs(g.x), abs(g.y)) + k), -6.0, 6.0) * s;
        vec4 q = 0.5 * (texture(t, u - g / 6.0) + texture(t, u + g / 6.0)), w = q * 0.5 + 0.25 * (texture(t, u - g * 0.5) + texture(t, u + g * 0.5)); float l = L(w); o = l < lo || l > hi ? q : w; }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const copy = new THREE.Mesh(tri, copyM), copyS = new THREE.Scene(), copyC = new THREE.Camera(); copy.frustumCulled = false; copyS.add(copy);
  const begin = () => { r.setRenderTarget(film); film.scissorTest = false; film.viewport.set(0, 0, film.width, film.height); r.setRenderTarget(film); r.setClearColor(0, 0); r.clear(); };
  const shoot = (st: Stage, x: number, y: number, w: number, h: number) => { const k = film.width / vw; film.viewport.set(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k)); film.scissor.copy(film.viewport); film.scissorTest = true; r.setRenderTarget(film); r.render(st.scene, st.camera); };
  const show = () => { r.setRenderTarget(null); r.render(copyS, copyC); };
  // On a first visit the graphics driver has to translate every shader. Handing it a few at a time, and waiting between, keeps the page scrolling smoothly while it works.
  const gl = r.getContext() as WebGL2RenderingContext;
  const drained = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!f) return; for (let i = 0; i < 1500; i++) { await nap(i < 4 ? 0 : 6); const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; } gl.deleteSync(f); };
  type Drawn = THREE.Mesh<THREE.BufferGeometry, THREE.Material>; interface Prog { id: number; isReady(): boolean }
  const prime = async (st: Stage) => {
    const kinds = new Map<THREE.Material, Drawn>(), things: Drawn[] = [], culled = new Set<Drawn>(); st.update(0, 0.016, 0); st.scene.updateMatrixWorld(true); st.scene.traverse((o) => { const m = (o as Drawn).material; if (!m) return; things.push(o as Drawn); if (o.frustumCulled) { culled.add(o as Drawn); o.frustumCulled = false; } if (!kinds.has(m)) kinds.set(m, o as Drawn); });
    const prog = (m: THREE.Material) => (r.properties.get(m) as { currentProgram?: Prog }).currentProgram, wait: Prog[] = [], seen = new Set<Prog>();
    for (const [m, o] of kinds) { r.setRenderTarget(film); r.compile(o, st.camera, st.scene); const p = prog(m); if (!p || seen.has(p)) continue; seen.add(p); wait.push(p); while (wait.length > 2) { const k = wait.findIndex((q) => q.isReady()); if (k >= 0) wait.splice(k, 1); else await nap(4); } }
    while (wait.some((p) => !p.isReady())) await nap(4);
    // then the first draw of each, a kind at a time, into the hidden buffer
    const groups = new Map<string, Drawn[]>(); for (const o of things) { const k = `${prog(o.material)?.id}|${o.material.transparent}|${o.material.blending}|${o.material.side}|${o.castShadow}`; groups.set(k, [...(groups.get(k) ?? []), o]); o.layers.set(1); }
    for (const g of groups.values()) { g.forEach((o) => o.layers.set(0)); r.shadowMap.needsUpdate = true; begin(); shoot(st, 0, 0, vw, vh); await drained(); }
    culled.forEach((o) => { o.frustumCulled = true; });
  };
  let frame = 0; const lit = new Set<object>(); let vw = 0, vh = 0, dpr = 1;
  const size = () => { vw = document.documentElement.clientWidth; vh = innerHeight; r.setPixelRatio(dpr); r.setSize(vw, vh); film.setSize(r.domElement.width, r.domElement.height); all.forEach(built); };
  // Sharpness: remembered from the last visit, otherwise judged from the graphics chip; draw() lowers it if frames run late.
  const chip = (() => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })(), strong = /Apple|NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Adreno.*7\d\d/i.test(chip), top = Math.min(devicePixelRatio, 2);
  const remember = () => { try { localStorage.setItem('sharp', String(dpr)); } catch { /* private window */ } }; let kept = 0; try { kept = +(localStorage.getItem('sharp') ?? 0); } catch { /* private window */ }
  dpr = clamp(kept || (strong ? top : Math.min(top, 1.25)), Math.min(1, top), top); film.samples = strong && !(kept && kept < top) ? 4 : 0; copyM.uniforms.fx.value = a.life.soft.value = film.samples ? 0 : 1;
  size(); let queued = 0; new ResizeObserver(() => { cancelAnimationFrame(queued); queued = requestAnimationFrame(size); }).observe(document.documentElement); addEventListener('resize', size);
  const aim = (s: { pointer: THREE.Vector2 }, el: HTMLElement) => addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); s.pointer.set(clamp(((e.clientX - b.left) / b.width) * 2 - 1, -1.4, 1.4), clamp(1 - ((e.clientY - b.top) / b.height) * 2, -1.2, 1.2)); }, { passive: true });
  aim(H, H.el); const tp = new THREE.Vector2(); aim({ pointer: tp }, $('#s-contact'));
  const lampBtn = $('#lamp'); let lampOk = false; const toggle = async () => { if (!lampOk) { lampBtn.textContent = 'Turning on the lamp'; await H.warm(r).catch(() => {}); lampOk = true; } H.toggle(); $('.hero').classList.toggle('night', H.night); lampBtn.setAttribute('aria-pressed', String(H.night)); lampBtn.textContent = H.night ? 'Open the blinds' : 'Turn on the lamp'; lampLight(); };
  const nav = $('#nav'); let lastY = 0; const darks = [$('#about'), $('#contact')];
  function lampLight() { const y = scrollY + 40; nav.classList.toggle('light', darks.some((d) => y >= d.offsetTop && y < d.offsetTop + d.offsetHeight) || (H.night && y < H.el.offsetHeight)); }
  const at = (e: MouseEvent) => { const b = H.el.getBoundingClientRect(); return H.hit(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  lampBtn.addEventListener('click', () => void toggle()); H.el.addEventListener('click', (e) => { const h = at(e); if (h === 'lamp') void toggle(); else if (h) H.wave(); }); H.el.addEventListener('pointermove', (e) => { H.el.style.cursor = at(e) ? 'pointer' : ''; });
  $('#copy').addEventListener('click', () => T?.throwPlane());
  performance.mark('world'); let last = 0, slow = 0; const sum = $('#sum');
  const draw = (ms: number) => {
    const t = ms / 1000, raw = last ? t - last : 0.016, dt = Math.min(0.05, raw); last = t; lenis?.raf(ms);
    const y = scrollY; if (Math.abs(y - lastY) > 6) { nav.classList.toggle('away', y > lastY && y > vh * 0.4); lastY = y; } lampLight();
    if (win.open) return;
    // step resolution down on slower graphics
    if (raw > 0.03 && raw < 0.25) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); slow = 0; size(); remember(); }
    canvas.style.transform = `translateY(${y}px)`; begin();
    frame++; if (T) T.pointer.copy(tp);
    for (const q of queue) if (!q.st) { const b = q.el.closest('section')!.getBoundingClientRect(); if (b.top < vh * 1.2 && b.bottom > -vh * 0.2) void raise(q); }
    for (const s of all) {
      const b = s.el.getBoundingClientRect(); if (b.bottom <= 0 || b.top >= vh || !b.height) continue;
      const host = s.el.closest('section')!.getBoundingClientRect(), p = host.height > vh * 1.5 ? clamp(-host.top / (host.height - vh)) : clamp(-host.top / host.height);
      a.life.dim.value = s.dim ?? 1; s.update(t, dt, p); r.shadowMap.needsUpdate = frame % 2 === 0 || !lit.has(s); lit.add(s); // shadows redraw on alternate frames
shoot(s, b.left, vh - b.bottom, b.width, b.height);
    }
    show();
    const n = (A?.built ?? 0) * planLi.length; planLi.forEach((l, i) => l.classList.toggle('on', i < n - 0.3)); sum.textContent = (A?.built ?? 0) > 0.97 ? 'Apply complete. 8 added, 0 destroyed.' : ''; if (K) showJob(K.index);
  };
  r.autoClear = false; r.setRenderTarget(film);
  r.setRenderTarget(null); const final = r.compileAsync(copyS, copyC); await prime(H); await final; r.setRenderTarget(null); show(); await drained(); performance.mark('compiled');
    draw(performance.now()); await drained(); if (onLive()) void toggle(); H.intro(); performance.mark('live'); last = 0; r.setAnimationLoop(draw);
  // the other rooms are prepared while nothing else is going on
  setTimeout(async () => { for (const q of queue) { await raise(q); await nap(250); } if (!lampOk) { await H.warm(r).catch(() => {}); lampOk = true; } }, 1500);
  if (import.meta.env.DEV) Object.assign(window, { W: { draw, film, H, get A() { return A; }, get K() { return K; }, get T() { return T; }, r, all, async raise() { for (const q of queue) await raise(q); }, step(n = 120) { r.setAnimationLoop(null); let t = performance.now(); for (let i = 0; i < n; i++) draw((t += 16)); r.setAnimationLoop(draw); last = 0; }, prime, get dpr() { return dpr; }, set dpr(v: number) { dpr = v; size(); } } });
}
