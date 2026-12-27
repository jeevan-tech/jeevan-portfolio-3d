import '@fontsource-variable/plus-jakarta-sans'; import '@fontsource/jetbrains-mono/latin-400.css'; import './style.css';
import Lenis from 'lenis';
import { contact as C, jobs, projects, type Project } from './data';
import { clamp, hyd, reduced } from './util';
import { light, scenes } from './light';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, all = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ── words ────────────────────────────────────────────────
const plan: [string, string][] = [['cloud', 'AWS, RDS, Terraform'], ['delivery', 'Jenkins, Spinnaker, Git, CI/CD'], ['code', 'Java, PHP, React, REST, MySQL'], ['leadership', 'Agile, Scrum, full SDLC'], ['certified', 'PMP, AWS Cloud Practitioner'], ['degree', 'MS Computer Science, NYIT']];
$('#plan').innerHTML = plan.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const say = $('#say'); say.innerHTML = say.textContent!.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(' '); const words = all('#say span');
$('#jobs').innerHTML = jobs.map((j) => `<li><p class="when">${j.from} – ${j.to}</p><h3>${j.role}</h3><p class="co">${j.company}, ${j.place}</p><p class="did">${j.text}</p><p class="tools">${j.tools}</p></li>`).join('');
const items = all('#jobs li');
$('#years').innerHTML = jobs.map((j, i) => `<button data-i="${i}" aria-label="${j.company}, ${j.from} to ${j.to}"><span>${j.from.slice(0, 3)}</span> ${j.from.slice(-4)}</button>`).join(''); const years = all('#years button');
$('#rows').innerHTML = projects.map((p, i) => `<li><button data-id="${p.id}"><i aria-hidden="true">${i + 1}</i><span class="pic"><img src="${p.shot}" alt="" loading="lazy" width="1280" height="822"></span><strong>${p.name}</strong><span class="ln">${esc(p.line)}</span></button></li>`).join('');
$('#peek').innerHTML = projects.map((p) => `<img src="${p.shot}" alt="" loading="lazy" width="1280" height="822">`).join('');
const mail = $<HTMLAnchorElement>('#mail'); mail.href = `mailto:${C.email}`; mail.textContent = C.email;
$('#links').innerHTML = [['LinkedIn', C.linkedin], ['GitHub', C.github], ['WhatsApp', C.whatsapp], [C.phone, `tel:${C.tel}`]].map(([n, h]) => `<li><a href="${h}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${n}</a></li>`).join('');

// ── scrolling ────────────────────────────────────────────
const lenis = reduced ? null : new Lenis({ lerp: .1 });
const go = (y: number | HTMLElement) => lenis ? lenis.scrollTo(y, { duration: 1.5 }) : typeof y === 'number' ? scrollTo(0, y) : y.scrollIntoView();
all<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const t = $(a.hash); go(t); t.tabIndex = -1; t.focus({ preventScroll: true }); }));
const career = $('#career'), through = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - innerHeight)); };
$('#years').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) go(career.offsetTop + (career.offsetHeight - innerHeight) * ((+b.dataset.i! + .5) / jobs.length)); });

// ── the hour ─────────────────────────────────────────────
const real = () => { const h = hyd(); return h.h + h.m / 60; }, dial = $<HTMLInputElement>('#dial'), hourText = $('#hour'); let picked: number | null = null;
const say12 = (h: number) => { const m = Math.floor(h * 60 + .01), H = Math.floor(m / 60) % 24; return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
const now = () => { const h = picked ?? real(); hourText.textContent = say12(h); if (picked === null) dial.value = String(h); dial.setAttribute('aria-valuetext', say12(h)); dial.style.setProperty('--at', `${h / 24 * 100}%`); $('#clock').textContent = say12(real()); };
dial.addEventListener('input', () => { picked = +dial.value; now(); }); now(); setInterval(now, 10000);

// ── the walk: four photographs, one approach ─────────────
// Each frame says where the head is in the photo, how tall it is, and which job it starts on. Every photograph takes over
// at the size the last one reached, with a clean cut, like one stride to the next.
const frames = [{ id: 5, h: 2000, x: 664, y: 602, head: 184, job: 0 }, { id: 7, h: 2000, x: 580, y: 704, head: 224, job: 2 }, { id: 2, h: 2000, x: 644, y: 204, head: 247, job: 4 }, { id: 6, h: 1470, x: 620, y: 60, head: 530, job: 6 }], wide = 1334;
const film = $('#film'); film.innerHTML = frames.map((f) => `<img data-src="/me/walk${f.id}.webp" alt="" width="${wide}" height="${f.h}">`).join(''); const shots = [...film.children] as HTMLImageElement[];
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); shots.forEach((m) => { m.src = m.dataset.src!; void m.decode().catch(() => {}); }); } }, { rootMargin: '200% 0px' }).observe(career);
let jobAt = -1;
function walk(p: number) {
  const W = film.clientWidth, H = film.clientHeight; if (!W) return; const at = p * jobs.length, k = frames.reduce((n, f, i) => at >= f.job ? i : n, 0), f = frames[k];
  const s = Math.max(H * .135 * Math.pow(3.1, p) / f.head, W / 2 / Math.min(f.x, wide - f.x), H / f.h), top = clamp(H * (.30 - .16 * p), H - (f.h - f.y) * s, f.y * s);
  shots.forEach((m, i) => { m.style.visibility = i === k ? 'visible' : 'hidden'; }); shots[k].style.transform = `translate3d(${W / 2 - f.x * s}px,${top - f.y * s}px,0) scale(${s})`;
  const i = Math.min(jobs.length - 1, Math.floor(at)); if (i !== jobAt) { jobAt = i; items.forEach((l, n) => { l.classList.toggle('on', n === i); l.classList.toggle('past', n < i); }); years.forEach((b, n) => { b.classList.toggle('on', n <= i); n === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }); }
}

// ── every frame ──────────────────────────────────────────
const pointer = { x: 0, y: 0 }; if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
const narrow = matchMedia('(max-width: 860px), (max-aspect-ratio: 1/1)'), nav = $('#nav'), dark = all('[data-dark]'); let lastP = -1, lit = -1;
const loop = (t: number) => {
  lenis?.raf(t); const p = through(career); if (p !== lastP) { lastP = p; walk(p); }
  const r = say.getBoundingClientRect(), n = Math.round(clamp((innerHeight * .86 - r.top) / (r.height + innerHeight * .34)) * words.length); if (n !== lit) { lit = n; words.forEach((w, i) => w.classList.toggle('on', i < n)); }
  nav.classList.toggle('light', dark.some((d) => { if (d === career && !narrow.matches) return false; const b = d.getBoundingClientRect(); return b.top <= 40 && b.bottom > 40; }));
  nav.classList.toggle('away', narrow.matches && $('#contact').getBoundingClientRect().top < -40);
  requestAnimationFrame(loop);
}; requestAnimationFrame(loop); addEventListener('resize', () => { lastP = -1; });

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
win.addEventListener('close', () => { if (!win.open) shut(); }); $('#w-close').addEventListener('click', shut); win.addEventListener('click', (e) => { if (e.target === win) shut(); });
const rows = all('#rows button'), peeks = all('#peek img'), peek = (i: number) => { rows.forEach((r, k) => r.classList.toggle('on', k === i)); peeks.forEach((m, k) => m.classList.toggle('on', k === i)); }; peek(0);
rows.forEach((r, i) => { r.addEventListener('pointerenter', () => peek(i)); r.addEventListener('focus', () => peek(i)); r.addEventListener('click', () => open(projects[i])); });
addEventListener('keydown', (e) => { const n = +e.key; if (win.open || !(n >= 1 && n <= projects.length) || e.metaKey || e.ctrlKey || e.altKey || e.target === dial) return; const b = $('#projects').getBoundingClientRect(); if (b.top > innerHeight * .6 || b.bottom < innerHeight * .3) return; peek(n - 1); open(projects[n - 1]); });
const route = () => { const p = projects.find((q) => location.hash === `#project/${q.id}`); if (p && !win.open) { $('#projects').scrollIntoView(); open(p, false); } else if (!p && win.open) shut(); }; addEventListener('popstate', route); route();
$('#copy').addEventListener('click', async () => { const b = $('#copy'); try { await navigator.clipboard.writeText(C.email); b.textContent = 'Copied'; } catch { b.textContent = 'Press and hold the address to copy'; } setTimeout(() => { b.textContent = 'Copy email'; }, 2200); });

// ── light ────────────────────────────────────────────────
// A finished picture is on screen first; the living light fades in over it and the page works without it.
const hour = () => picked ?? real();
const upright = innerWidth / innerHeight < 1;
light($<HTMLCanvasElement>('#sunlight'), upright ? scenes.phone : scenes.wide, () => ({ hour: hour(), mx: pointer.x, my: pointer.y, lift: clamp(scrollY / innerHeight) * .5 })).catch((e) => { console.warn(e); $('.dialbox').hidden = true; });
const later = (section: string, canvas: string, scene: Parameters<typeof light>[1]) => new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); light($<HTMLCanvasElement>(canvas), scene, () => ({ hour: hour(), mx: pointer.x, my: pointer.y, lift: 0 })).catch((err) => { console.warn(err); $(section).classList.add('plain'); }); }, { rootMargin: '120% 0px' }).observe($(section));
later('#about', '#sunlight1', scenes.about); later('#contact', '#sunlight2', upright ? scenes.talkUp : scenes.talk);
