// Builds each project's real source from GitHub into a static, server-less demo under public/demos/.
// Only the network edge is replaced: see demos/apps/<name>/ for each bridge.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..'), D = resolve(root, 'demos'), SRC = resolve(D, '.src'), OUT = resolve(root, 'public/demos');
const req = createRequire(resolve(D, 'package.json'));
const load = (m) => import(pathToFileURL(req.resolve(m)).href);
const repos = { aegis: 'aegis-os-sentinel', ghost: 'Ghost-Market', skillup: 'Skill-Up-', stratos: 'stratos-os', attendance: 'attendance-app', factory: 'micro-app-factory' };
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), names = only.length ? only : Object.keys(repos);
mkdirSync(SRC, { recursive: true });
for (const n of names) if (!existsSync(resolve(SRC, repos[n]))) execFileSync('git', ['clone', '-q', '--depth', '1', `https://github.com/jeevan-tech/${repos[n]}`, resolve(SRC, repos[n])], { stdio: 'inherit' });

const { build } = await load('vite'); const react = (await load('@vitejs/plugin-react')).default; const tw = (await load('@tailwindcss/vite')).default;
const s = (p) => resolve(SRC, p), a = (p) => resolve(D, 'apps', p);
// The attendance app was written for a workplace. Names listed in the git-ignored demos/private-names.json are swapped out before bundling, and the build fails if one survives.
const P = names.includes('attendance') ? JSON.parse(readFileSync(resolve(D, 'private-names.json'), 'utf8')) : null;
const scrub = { name: 'scrub', enforce: 'pre', transform(code, id) {
  if (!id.includes('/attendance-app/src/')) return null;
  const owner = /manager\/page|users\/bulk/.test(id) ? 'maya.rao@example.com' : id.includes('dashboard/') ? 'arjun.mehta@example.com' : 'nobody@example.com';
  return { code: P.pairs.reduce((c, [re, fl, to]) => c.replace(new RegExp(re, fl), to), code.replace(new RegExp(P.owner, 'gi'), owner)), map: null };
} };
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(resolve(d, e.name)) : resolve(d, e.name)));
// the generated pages point at two image services that have since closed, so those pictures become plain labelled tiles
const tile = (label, bg = '7c4a6b', fg = 'ffffff') => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#${bg}"/><text x="200" y="158" font-family="sans-serif" font-size="26" fill="#${fg}" text-anchor="middle">${label}</text></svg>`).replace(/[()']/g, (c) => '%' + c.charCodeAt(0).toString(16));
const GONE = /https:\/\/images\.unsplash\.com\/photo-(?:1502444330042|1507003211169|1500048991970|1509631179644|1519491879027|1494790108377|1521111617267|1521590832167|1520341908868|1544161514|1529626461356|1547425260|1558229797|1597349141706|1560066986)-[^"'\s)]*/g; // stock photos that have been taken down
const mend = (h) => h.replaceAll("'serviceWorker' in navigator", 'false').replace(/ (integrity|crossorigin|referrerpolicy)="[^"]*"/g, '').replace(/<link rel="manifest"[^>]*>/g, '').replace(GONE, tile('photo', '8d7f9c')).replace(/https:\/\/via\.placeholder\.com\/\d+x?\d*\/(\w+)\/(\w+)\?text=([\w+]+)/g, (_, b, f, t) => tile(t.replaceAll('+', ' '), b, f)).replace(/https:\/\/source\.unsplash\.com\/random\/\d+x\d+\/\?([\w,]+)/g, (_, t) => tile(t.replaceAll(',', ' ')));
const factory = () => { const dir = s('micro-app-factory/public/apps'); return Object.fromEntries(readdirSync(dir).filter((f) => readFileSync(resolve(dir, f), 'utf8').includes('</html>')).map((f) => [readFileSync(resolve(dir, f), 'utf8').match(/<title>([^<]*)/)[1], f.replace('.html', '')])); };
const conf = {
  attendance: { alias: { '@/lib/supabase': a('attendance/supabase.ts'), '@att': s('attendance-app/src'), 'next/link': a('attendance/next-link.ts'), 'next/navigation': a('ghost/next-navigation.ts'), 'next/server': a('ghost/next-server.ts') }, plugins: [scrub] },
  factory: { alias: { '@factory': s('micro-app-factory') }, define: names.includes('factory') ? { __FACTORY_APPS__: JSON.stringify(factory()) } : {} },
  aegis: { alias: { '@': s('aegis-os-sentinel/apps/web/src'), 'next/dynamic': a('aegis/next-dynamic.tsx') }, define: { 'process.env.NEXT_PUBLIC_API_URL': '"/__aegis"' } },
  ghost: { alias: { '@': s('Ghost-Market/dashboard/src'), 'next/navigation': a('ghost/next-navigation.ts'), 'next/server': a('ghost/next-server.ts'), path: a('ghost/empty.ts'), fs: a('ghost/empty.ts') }, define: { 'process.env': '({DEMO_MODE:"true",NODE_ENV:"production",GEMINI_API_KEY:"in-browser-stand-in"})' }, external: ['child_process'] },
  stratos: { alias: { '@stratos': s('stratos-os/apps/desktop/src') }, input: ['index.html', 'window.html'] },
};
for (const n of names) {
  const out = resolve(OUT, n); rmSync(out, { recursive: true, force: true });
  if (n === 'skillup') {
    const from = s('Skill-Up-'); cpSync(resolve(from, 'web'), out, { recursive: true });
    // served from a sub-path, so root-absolute asset URLs become relative
    for (const [f, re, to] of [['avatar.js', '"/avatar/', '"./avatar/'], ['avatar/sam.json', /"\/avatar\//g, '"./avatar/']]) { const p = resolve(out, f); writeFileSync(p, readFileSync(p, 'utf8').replaceAll(re, to)); }
    execFileSync('zip', ['-qr', resolve(out, 'apexhire.zip'), 'apexhire', '-x', '*__pycache__*'], { cwd: from });
    mkdirSync(resolve(out, 'py'));
    for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) cpSync(resolve(D, 'node_modules/pyodide', f), resolve(out, 'py', f));
    for (const f of ['index.html', 'bridge.js', 'worker.js']) cpSync(a(`skillup/${f}`), resolve(out, f));
  } else {
    const c = conf[n];
    await build({ root: a(n), base: './', logLevel: 'warn', configFile: false, plugins: [...(c.plugins ?? []), react(), tw()], define: c.define,
      resolve: { alias: c.alias, dedupe: ['react', 'react-dom', 'three'] },
      build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 3000, minify: !process.env.DEBUG, rollupOptions: { external: c.external, input: (c.input ?? ['index.html']).map((f) => a(`${n}/${f}`)) } } });
  }
  if (n === 'factory') { mkdirSync(resolve(out, 'apps')); for (const f of Object.values(factory())) writeFileSync(resolve(out, 'apps', f + '.html'), mend(readFileSync(s(`micro-app-factory/public/apps/${f}.html`), 'utf8'))); }
  if (n === 'attendance') for (const f of walk(out)) { const t = readFileSync(f, 'utf8'); for (const b of P.banned) { const m = t.match(new RegExp(b, 'i')); if (m) { const near = t.slice(m.index - 40, m.index + 60); rmSync(out, { recursive: true }); throw new Error(`private name /${b}/ survived: ${near}`); } } }
  console.log('built', n);
}
