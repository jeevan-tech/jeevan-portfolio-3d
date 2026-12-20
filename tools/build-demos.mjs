// Builds each project's real source from GitHub into a static, server-less demo under public/demos/.
// Only the network edge is replaced: see demos/apps/<name>/ for each bridge.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..'), D = resolve(root, 'demos'), SRC = resolve(D, '.src'), OUT = resolve(root, 'public/demos');
const req = createRequire(resolve(D, 'package.json'));
const load = (m) => import(pathToFileURL(req.resolve(m)).href);
const repos = { aegis: 'aegis-os-sentinel', ghost: 'Ghost-Market', skillup: 'Skill-Up-', stratos: 'stratos-os' };
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), names = only.length ? only : Object.keys(repos);
mkdirSync(SRC, { recursive: true });
for (const n of names) if (!existsSync(resolve(SRC, repos[n]))) execFileSync('git', ['clone', '-q', '--depth', '1', `https://github.com/jeevan-tech/${repos[n]}`, resolve(SRC, repos[n])], { stdio: 'inherit' });

const { build } = await load('vite'); const react = (await load('@vitejs/plugin-react')).default; const tw = (await load('@tailwindcss/vite')).default;
const s = (p) => resolve(SRC, p), a = (p) => resolve(D, 'apps', p);
const conf = {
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
    await build({ root: a(n), base: './', logLevel: 'warn', configFile: false, plugins: [react(), tw()], define: c.define,
      resolve: { alias: c.alias, dedupe: ['react', 'react-dom', 'three'] },
      build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 3000, minify: !process.env.DEBUG, rollupOptions: { external: c.external, input: (c.input ?? ['index.html']).map((f) => a(`${n}/${f}`)) } } });
  }
  console.log('built', n);
}
