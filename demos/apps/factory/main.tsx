// The factory's real page. Gemini is the one part that cannot run here, so each request replays an app the factory already built.
import '@fontsource-variable/inter';
import './app.css';
import { createRoot } from 'react-dom/client';
import Home from '@factory/app/page';
const APPS: [string, string, string][] = [
  ['Calorie tracker', 'A calorie tracker where I log meals and see my daily total', 'calorie|meal|diet|food log|fitness'],
  ['Grocery list', 'A grocery list I can tick off as I go', 'grocer|shopping list|ingredient'],
  ['Saree shop', 'An online shop for my saree boutique', 'saree|boutique|shop|store|fashion'], ['Hair salon', 'A booking app for my hair salon', 'salon|saloon|hair|spa|barber|beauty'],
  ['To-do list', 'A simple to-do app that remembers my tasks', 'to-?do|task|remind|checklist'], ['Dating app', 'A dating app where people find a match', 'dating|match|love'],
];
const files = __FACTORY_APPS__ as Record<string, string>; // title → file, read from the repo at build time
const pick = (re: string) => Object.entries(files).find(([t]) => new RegExp(re, 'i').test(t))?.[1];
const real = window.fetch.bind(window);
window.fetch = async (input: any, init?: RequestInit) => {
  if (String(input?.url ?? input) !== '/api/generate') return real(input, init);
  const { prompt } = JSON.parse(String(init?.body)), hit = APPS.find((a) => new RegExp(a[2], 'i').test(prompt)), f = hit && pick(hit[2]);
  await new Promise((r) => setTimeout(r, f ? 2600 : 500));
  if (!f) return Response.json({ error: 'No live AI in this demo, so it can only replay apps it has already built. Try a salon, saree shop, grocery list, to-do list, calorie tracker or dating app.' }, { status: 503 });
  return Response.json({ success: true, id: f, url: `./apps/${f}.html`, html: await (await real(`./apps/${f}.html`)).text() });
};
const build = (text: string) => { const t = document.querySelector('textarea')!; Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(t, text); t.dispatchEvent(new Event('input', { bubbles: true })); requestAnimationFrame(() => t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))); };
createRoot(document.getElementById('root')!).render(<><div className="ideas" style={{ background: '#050510' }}><span>Try one:</span>{APPS.map((a) => <button key={a[0]} onClick={() => build(a[1])}>{a[0]}</button>)}</div><Home /></>);
const auto = APPS.find((a) => location.hash === '#' + a[0].toLowerCase().replace(/ /g, '-')); if (auto) setTimeout(() => build(auto[1]), 600);
