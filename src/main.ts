import '@fontsource-variable/gabarito'; import '@fontsource-variable/figtree'; import '@fontsource/jetbrains-mono/latin-400.css'; import './style.css';
import Lenis from 'lenis';
import { contact as C, jobs, projects, type Project } from './data';
import { clamp, hyd, reduced } from './util';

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
// The page is complete without it: a still of the desk is already on screen. The live scene loads behind the still and fades in over it.
route();
let live = false, lampAsked = false; const lampBtn = $('#lamp'), early = () => { lampAsked = !lampAsked; lampBtn.textContent = lampAsked ? 'Turning on the lamp' : 'Turn on the lamp'; }; lampBtn.addEventListener('click', early);
const plain = (t: number) => { if (live) return; lenis?.raf(t); const b = careerEl.getBoundingClientRect(); showJob(Math.round(clamp(-b.top / (b.height - innerHeight)) * 6)); requestAnimationFrame(plain); }; requestAnimationFrame(plain);
const flat = (e: unknown) => { console.error(e); live = false; lampBtn.hidden = true; planLi.forEach((l) => l.classList.add('on')); $('#sum').textContent = 'Apply complete. 8 added, 0 destroyed.'; };
const start = () => import('./world').then(({ world }) => world({ lenis, win, showJob, planLi, onLive() { live = true; lampBtn.removeEventListener('click', early); document.body.classList.remove('loading'); return lampAsked; } })).catch(flat);
requestAnimationFrame(() => setTimeout(start)); // after the first paint, never before it
