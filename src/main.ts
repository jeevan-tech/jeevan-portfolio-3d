import '@fontsource-variable/gabarito'; import '@fontsource-variable/figtree'; import '@fontsource/jetbrains-mono/latin-400.css'; import './style.css';
import * as THREE from 'three';
import Lenis from 'lenis';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadCharacter } from './character';
import { contact as C, jobs, projects, type Project } from './data';
import { about, type About } from './scenes/about'; import { career, type Career } from './scenes/career'; import { contact, type Contact } from './scenes/contact'; import { hero } from './scenes/hero';
import { clamp, hyd, reduced, type Stage } from './scenes/kit';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ── content ──────────────────────────────────────────────
const plan: [string, string][] = [['name', 'Jeevan Sai Santosh Baliji'], ['location', 'Hyderabad, India'], ['cloud', 'AWS, RDS, Terraform'], ['delivery', 'Jenkins, Spinnaker, Git, CI/CD'], ['code', 'Java, PHP, React, REST, MySQL'], ['leadership', 'Agile, Scrum, full SDLC'], ['certified', 'PMP, AWS Cloud Practitioner'], ['degree', 'MS Computer Science, NYIT']];
$('#plan').innerHTML = plan.map(([k, v]) => `<li><i>+</i><b>${k}</b><span>${v}</span></li>`).join('');
const planLi = [...document.querySelectorAll('#plan li')];
$('#stops').innerHTML = jobs.map((j, i) => `<li><button data-i="${i}" aria-label="${j.company}, ${j.from}">${j.from.slice(-4)}</button></li>`).join('');
$('#cards').innerHTML = projects.map((p) => `<button class="card" data-id="${p.id}"><span class="shot"><img src="${p.shot}" alt="" loading="lazy" width="1280" height="822"></span><strong>${p.name}</strong><span class="ln">${esc(p.line)}</span><span class="go">${p.live ? 'Open the live site' : 'Run it'}</span></button>`).join('');
const mail = $<HTMLAnchorElement>('#mail'); mail.href = `mailto:${C.email}`; mail.textContent = C.email;
$('#links').innerHTML = [['LinkedIn', C.linkedin], ['GitHub', C.github], ['WhatsApp', C.whatsapp], [C.phone, `tel:${C.tel}`]].map(([n, h]) => `<li><a href="${h}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${n}</a></li>`).join('');
let shown = -1; const jobEl = $('#job'), stops = [...document.querySelectorAll('#stops li')];
function showJob(i: number) {
  if (i === shown) return; shown = i; const j = jobs[i];
  jobEl.innerHTML = `<p class="when">${j.from} to ${j.to}</p><h3>${j.role}</h3><p class="co">${j.company}, ${j.place}</p><p>${j.text}</p><p class="tools">${j.tools}</p>`;
  jobEl.classList.remove('swap'); void jobEl.offsetWidth; jobEl.classList.add('swap');
  stops.forEach((s, k) => { s.classList.toggle('on', k <= i); const b = s.firstElementChild!; k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
}
showJob(0);
const tick = () => { const h = hyd(); $('#clock').textContent = `${h.h % 12 || 12}:${String(h.m).padStart(2, '0')} ${h.h < 12 ? 'am' : 'pm'}`; }; tick(); setInterval(tick, 10000);

// ── scrolling ────────────────────────────────────────────
const lenis = reduced ? null : new Lenis({ lerp: 0.11 });
const go = (y: number | HTMLElement) => lenis ? lenis.scrollTo(y, { duration: 1.5 }) : typeof y === 'number' ? scrollTo(0, y) : y.scrollIntoView();
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.hash && a.addEventListener('click', (e) => { e.preventDefault(); const t = $(a.hash); go(t); t.tabIndex = -1; t.focus({ preventScroll: true }); }));
const careerEl = $('#career');
$('#stops').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) go(careerEl.offsetTop + (careerEl.offsetHeight - innerHeight) * (+b.dataset.i! / 6)); });

// ── project window ───────────────────────────────────────
const win = $<HTMLDialogElement>('#win'); let frame: HTMLIFrameElement | null = null;
function open(p: Project, push = true) {
  const url = p.demo ?? p.live!, f = document.createElement('iframe'); $('#w-name').textContent = p.name;
  frame?.remove(); frame = f; f.id = 'w-frame'; f.title = `${p.name}, running`; f.allow = 'clipboard-write; microphone; fullscreen'; f.onload = () => f.classList.add('up'); f.src = url; $('.run').append(f); // a new frame each time keeps the Back button clean
  const repo = $<HTMLAnchorElement>('#w-repo'); repo.hidden = !p.repo; repo.href = p.repo ?? ''; $<HTMLAnchorElement>('#w-open').href = url;
  $('#w-info').innerHTML = `<h3>What it is</h3><p>${esc(p.what)}</p><h3>Try this</h3><p>${esc(p.tryThis)}</p><h3>What is real here</h3><p>${esc(p.honest)}</p><h3>Built with</h3><p>${esc(p.stack)}</p>`;
  win.showModal(); lenis?.stop(); document.documentElement.style.overflow = 'hidden'; if (push) history.pushState({ p: p.id }, '', `#project/${p.id}`);
}
function shut() { if (win.open) win.close(); frame?.remove(); frame = null; lenis?.start(); document.documentElement.style.overflow = ''; if (location.hash.startsWith('#project/')) history.replaceState(null, '', location.pathname + location.search); }
win.addEventListener('close', () => { if (!win.open) shut(); }); // Escape key
$('#w-close').addEventListener('click', shut); win.addEventListener('click', (e) => { if (e.target === win) shut(); });
$('#cards').addEventListener('click', (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>('.card'); if (c) open(projects.find((p) => p.id === c.dataset.id)!); });
const route = () => { const p = projects.find((q) => location.hash === `#project/${q.id}`); if (p && !win.open) { $('#projects').scrollIntoView(); open(p, false); } else if (!p && win.open) shut(); };
addEventListener('popstate', route);
$('#copy').addEventListener('click', async () => { const b = $('#copy'); try { await navigator.clipboard.writeText(C.email); b.textContent = 'Copied'; } catch { b.textContent = 'Press and hold the address to copy'; } setTimeout(() => { b.textContent = 'Copy email'; }, 2200); });

// ── paint-on headings, tilting cards ──
document.documentElement.classList.add('js');
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('main h2').forEach((h) => { h.classList.add('brush'); seen.observe(h); });
if (!reduced && matchMedia('(hover: hover)').matches) document.querySelectorAll<HTMLElement>('.card').forEach((c) => {
  c.addEventListener('pointermove', (e) => { const b = c.getBoundingClientRect(); c.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 5}deg`); c.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 4}deg`); });
  c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
});

// ── 3D ───────────────────────────────────────────────────
const loader = $('#loader'), progress = (v: number) => loader.style.setProperty('--p', `${Math.round(v * 100)}%`);
const ready = () => { progress(1); document.body.classList.remove('loading'); loader.classList.add('done'); setTimeout(() => loader.remove(), 700); };
route(); // a shared project link opens straight away, before any 3D
async function world() {
  const canvas = $<HTMLCanvasElement>('#gl'), r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, powerPreference: 'high-performance' });
  r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.localClippingEnabled = true;
  const [a] = await Promise.all([loadCharacter('/models/jeevan.mz', (p) => progress(0.1 + p * 0.6)), document.fonts.load('800 100px "Gabarito Variable"')]);
  performance.mark('assets'); const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  const H = hero(a, $('#s-hero'), env), all: Stage[] = [H]; let A: About | undefined, K: Career | undefined, T: Contact | undefined; performance.mark('hero');
  const built = (st: Stage) => { const b = st.el.getBoundingClientRect(); st.resize(b.width / Math.max(1, b.height)); };
  // the other rooms are built once the opening shot is done, or the moment you scroll towards one
  const queue: { el: HTMLElement; make(): Stage; st?: Stage; ok?: boolean }[] = [
    { el: $('#s-about'), make: () => (A = about(a, $('#s-about'), env)) }, { el: $('#s-career'), make: () => (K = career(a, $('#s-career'), env)) }, { el: $('#s-contact'), make: () => (T = contact(a, $('#s-contact'), env)) }];
  const raise = async (q: (typeof queue)[number]) => { if (q.st) return; const t0 = performance.now(); q.st = q.make(); built(q.st); performance.measure('build ' + q.el.id, { start: t0 }); r.setRenderTarget(film); await r.compileAsync(q.st.scene, q.st.camera).catch(() => {}); all.push(q.st); q.ok = true; };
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
  let frame = 0; const lit = new Set<object>(); let vw = 0, vh = 0, dpr = 1;
  const size = () => { vw = document.documentElement.clientWidth; vh = innerHeight; r.setPixelRatio(dpr); r.setSize(vw, vh); film.setSize(r.domElement.width, r.domElement.height); all.forEach(built); };
  size(); let queued = 0; new ResizeObserver(() => { cancelAnimationFrame(queued); queued = requestAnimationFrame(size); }).observe(document.documentElement); addEventListener('resize', size);
  const aim = (s: { pointer: THREE.Vector2 }, el: HTMLElement) => addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); s.pointer.set(clamp(((e.clientX - b.left) / b.width) * 2 - 1, -1.4, 1.4), clamp(1 - ((e.clientY - b.top) / b.height) * 2, -1.2, 1.2)); }, { passive: true });
  aim(H, H.el); const tp = new THREE.Vector2(); aim({ pointer: tp }, $('#s-contact'));
  const lampBtn = $('#lamp'), toggle = () => { H.toggle(); $('.hero').classList.toggle('night', H.night); lampBtn.setAttribute('aria-pressed', String(H.night)); lampBtn.textContent = H.night ? 'Open the blinds' : 'Turn on the lamp'; lampLight(); };
  const nav = $('#nav'); let lastY = 0; const darks = [$('#about'), $('#contact')];
  function lampLight() { const y = scrollY + 40; nav.classList.toggle('light', darks.some((d) => y >= d.offsetTop && y < d.offsetTop + d.offsetHeight) || (H.night && y < H.el.offsetHeight)); }
  const at = (e: MouseEvent) => { const b = H.el.getBoundingClientRect(); return H.hit(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  lampBtn.addEventListener('click', toggle); H.el.addEventListener('click', (e) => { const h = at(e); if (h === 'lamp') toggle(); else if (h) H.wave(); }); H.el.addEventListener('pointermove', (e) => { H.el.style.cursor = at(e) ? 'pointer' : ''; });
  $('#copy').addEventListener('click', () => T?.throwPlane());
  performance.mark('world'); let last = 0, slow = 0; const sum = $('#sum');
  const draw = (ms: number) => {
    const t = ms / 1000, raw = last ? t - last : 0.016, dt = Math.min(0.05, raw); last = t; lenis?.raf(ms);
    const y = scrollY; if (Math.abs(y - lastY) > 6) { nav.classList.toggle('away', y > lastY && y > vh * 0.4); lastY = y; } lampLight();
    if (win.open) return;
    // step resolution down on slower graphics
    if (raw > 0.03 && raw < 0.25) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); slow = 0; size(); }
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
  progress(0.85); await r.compileAsync(H.scene, H.camera).catch(() => {}); progress(0.95); performance.mark('compiled');
  { // time this graphics chip on the heaviest scene, then pick the sharpest resolution it can hold
    // a frame costs a fixed part (geometry, half a shadow pass) plus a part per pixel, so time two sizes and solve for both
    const gl = r.getContext(), px = new Uint8Array(4), one = (d: number, shadow: boolean) => { if (dpr !== d) { dpr = d; size(); } const t = performance.now(); H.update(0, 0.016, 0); r.shadowMap.needsUpdate = shadow; begin(); shoot(H, 0, 0, vw, vh); show(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    const top = Math.min(devicePixelRatio, 2), low = Math.min(1, top), smooth4 = (on: boolean) => { film.samples = on ? 4 : 0; film.dispose(); copyM.uniforms.fx.value = a.life.soft.value = on ? 0 : 1; }; let best = low;
    smooth4(false); dpr = 0; one(low, true); const c1 = Math.min(one(low, false), one(low, false));
    if (c1 < 17) { one(top, false); const c2 = one(top, false), k = Math.max(0.01, (c2 - c1) / Math.max(0.01, top * top - low * low)), fixed = Math.max(0, c1 - k * low * low); best = clamp(Math.sqrt(Math.max(0, 17 - fixed) / k), low, top); if (c2 < 7) { smooth4(true); one(top, false); if (one(top, false) > 12) smooth4(false); } }
    console.debug('probe', c1, best, film.samples); dpr = best; size();
  }
  H.intro(); performance.mark('live');
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60)); setTimeout(() => { const next = () => { const q = queue.find((q) => !q.st); if (q) idle(() => void raise(q).then(next)); else idle(() => { r.setRenderTarget(film); void H.warm(r).catch(() => {}); }); }; next(); }, reduced ? 100 : 5000);
  draw(performance.now()); r.setAnimationLoop(draw);
  if (import.meta.env.DEV) Object.assign(window, { W: { film, H, get A() { return A; }, get K() { return K; }, get T() { return T; }, r, all, async raise() { for (const q of queue) await raise(q); }, step(n = 120) { r.setAnimationLoop(null); let t = performance.now(); for (let i = 0; i < n; i++) draw((t += 16)); r.setAnimationLoop(draw); last = 0; }, get dpr() { return dpr; }, set dpr(v: number) { dpr = v; size(); } } });
}
world().catch((e) => { console.error(e); document.body.classList.add('flat'); const raf = (t: number) => { lenis?.raf(t); const b = careerEl.getBoundingClientRect(); showJob(Math.round(clamp(-b.top / (b.height - innerHeight)) * 6)); requestAnimationFrame(raf); }; requestAnimationFrame(raf); planLi.forEach((l) => l.classList.add('on')); }).finally(ready);
