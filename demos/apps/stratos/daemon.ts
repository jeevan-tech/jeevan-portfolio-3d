// A scripted stand-in for the Python daemon: same message protocol, acting on this pretend desktop.
type Sock = { push(m: unknown): void };
const socks = new Set<Sock>(), $ = (s: string) => document.querySelector(s) as HTMLElement;
const all = (m: unknown) => socks.forEach((s) => s.push(m)), sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let run = 0, stop = 0, volume = 60, calls = 0, pending: { id: string; done: (ok: boolean) => void } | null = null;
const uid = () => Math.random().toString(36).slice(2, 10);
const macros = [{ name: 'standup', phrase: 'start my day', steps: 3, created_at: Date.now() - 864e5 }];
const telemetry = () => all({ type: 'telemetry', telemetry: { ram_mb: { llm: 2300, daemon: 565, shell: 219, whisper: 160 }, cpu_pct: { daemon: 0.7, shell: 1.1 }, budget_mb: 4200, local_calls: calls, cloud_calls: 0, local_tokens: calls * 412, saved_usd: +(calls * 0.0031).toFixed(4) } });
const show = (title: string, body: string) => { const w = $('#win'); w.hidden = true; void w.offsetWidth; w.hidden = false; $('#wt').textContent = title; $('#wb').textContent = body; $('#app').textContent = title; };
const diffs = new Map<string, any>();

async function exec(text: string) {
  const id = `run-${++run}`, token = ++stop, q = text.toLowerCase().trim(); let i = 0;
  const ok = () => token === stop;
  const step = async (title: string, tool: string, act: () => void, o: { tier?: 0 | 1; risk?: string; ms?: number; detail?: string } = {}) => {
    if (!ok()) return; const s = { id: uid(), run_id: id, index: i++, title, tool, tier: o.tier ?? 0, risk: o.risk ?? 'SAFE', started_at: Date.now(), detail: o.detail };
    all({ type: 'state', phase: 'executing', detail: title }); all({ type: 'step', step: { ...s, status: 'running' } });
    await sleep(o.ms ?? 420); if (!ok()) { all({ type: 'step', step: { ...s, status: 'interrupted', ended_at: Date.now() } }); return; }
    act(); all({ type: 'step', step: { ...s, status: 'done', ended_at: Date.now() } });
  };
  const say = (t: string, good = true) => { if (!ok()) return; all({ type: 'reply', run_id: id, text: t, ok: good }); all({ type: 'state', phase: 'idle' }); calls++; telemetry(); };
  const think = async () => { all({ type: 'state', phase: 'thinking', detail: 'Planning on this machine' }); await sleep(900); };
  const ask = (summary: string, detail: string) => new Promise<boolean>((done) => { const a = uid(); pending = { id: a, done }; all({ type: 'state', phase: 'approval' }); all({ type: 'approval.request', request: { id: a, tool: 'shell_exec', summary, risk: 'CRITICAL', detail } }); });
  let m;
  if (/^(stop|cancel|halt)/.test(q)) { all({ type: 'state', phase: 'idle' }); return; }
  if ((m = q.match(/open (?:the |my )?([a-z ]+)/))) { const n = m[1].trim().replace(/\b\w/g, (c) => c.toUpperCase()); await step(`Open ${n}`, 'os_act', () => show(n, n === 'Terminal' ? 'jeevan@mac ~ % ' : `${n} is open.`)); return say(`${n} is open.`); }
  if ((m = q.match(/volume.*?(\d+)/)) || (m = q.match(/(louder|quieter|mute)/))) { volume = m[1] === 'louder' ? Math.min(100, volume + 15) : m[1] === 'quieter' ? Math.max(0, volume - 15) : m[1] === 'mute' ? 0 : Math.min(100, +m[1]); await step(`Set volume to ${volume}%`, 'os_act', () => ($('#vol').textContent = `Volume ${volume}%`)); return say(`Volume is at ${volume} percent.`); }
  if (/dark|light mode|appearance/.test(q)) { const d = /light/.test(q) ? false : !document.body.classList.contains('dark'); await step(`Switch to ${d ? 'dark' : 'light'} mode`, 'os_act', () => document.body.classList.toggle('dark', d)); return say(`${d ? 'Dark' : 'Light'} mode is on.`); }
  if (/fix|test/.test(q)) {
    await think();
    const term = (output: string, exit_code: number) => all({ type: 'terminal', entry: { id: uid(), command: 'pytest -q', cwd: '~/code/checkout', output, exit_code, started_at: Date.now() } });
    await step('Run the tests', 'shell_exec', () => { term('F..                                   [100%]\nFAILED test_cart.py::test_total - assert 30 == 27\n1 failed, 2 passed in 0.31s', 1); show('Terminal', '$ pytest -q\nFAILED test_cart.py::test_total\n  assert 30 == 27\n1 failed, 2 passed'); }, { tier: 1, ms: 900 });
    await step('Read cart.py', 'code_read', () => {}, { tier: 1, ms: 500 });
    await step('Snapshot, then patch cart.py', 'code_patch', () => { const d = { id: uid(), snapshot_id: uid(), path: 'cart.py', patch: '--- a/cart.py\n+++ b/cart.py\n@@ -4,4 +4,4 @@ def total(items, discount=0):\n     subtotal = sum(i.price for i in items)\n-    return subtotal\n+    return subtotal * (1 - discount)\n', created_at: Date.now(), undone: false }; diffs.set(d.snapshot_id, d); all({ type: 'diff', diff: d }); }, { tier: 1, risk: 'ELEVATED', ms: 1100 });
    await step('Run the tests again', 'shell_exec', () => { term('...                                   [100%]\n3 passed in 0.28s', 0); show('Terminal', '$ pytest -q\n...\n3 passed in 0.28s'); }, { tier: 1, ms: 900 });
    return say('The discount was never applied. I patched cart.py and all 3 tests pass. Undo is in the Flight Recorder.');
  }
  if (/delete|remove|erase|trash/.test(q)) {
    await think(); if (!ok()) return; const yes = await ask('Delete 14 files from Downloads', 'rm ~/Downloads/*.dmg   # 14 files, 3.1 GB');
    if (!yes) return say('Nothing was deleted.', true); await step('Delete 14 files', 'shell_exec', () => show('Finder', 'Downloads\n\n(empty)'), { tier: 1, risk: 'CRITICAL', ms: 700 }); return say('Deleted 14 files and freed 3.1 GB. The action is in the audit log.');
  }
  if (/start my day|standup/.test(q)) { await step('Open Calendar', 'os_act', () => show('Calendar', '10:00  Platform stand-up\n11:30  Release review\n15:00  1:1')); await step('Open Slack', 'os_act', () => show('Slack', '# platform\n3 unread messages')); await step('Set volume to 40%', 'os_act', () => { volume = 40; $('#vol').textContent = 'Volume 40%'; }); return say('Your day is set up. First meeting is at ten.'); }
  if (/time|clock/.test(q)) { return say(`It is ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`); }
  await think(); say('This browser demo only knows the commands on the buttons below. The Mac app plans the rest with a local model.', false);
}
(window as any).daemon = {
  join: (s: Sock) => socks.add(s),
  receive(s: Sock, m: any) {
    if (m.type === 'hello') { s.push({ type: 'welcome', version: 'browser demo', voice_available: false }); s.push({ type: 'state', phase: 'idle' }); s.push({ type: 'macros', macros }); telemetry(); }
    if (m.type === 'command') void exec(m.text);
    if (m.type === 'approval' && pending?.id === m.id) { const p = pending; pending = null; all({ type: 'approval.resolved', id: m.id, approved: m.approved }); p.done(m.approved); }
    if (m.type === 'stop' || m.type === 'interrupt') { stop++; pending = null; all({ type: 'state', phase: 'idle' }); }
    if (m.type === 'undo') { const d = diffs.get(m.snapshot_id); if (d) { d.undone = true; all({ type: 'diff', diff: d }); } }
    if (m.type === 'macro.run') void exec('start my day');
  },
};
for (const t of ['Fix the failing test', 'Delete the old installers', 'Switch to dark mode', 'Open Terminal', 'Set volume to 30', 'Start my day']) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { all({ type: 'transcript', text: t, final: true }); void exec(t); }; $('#try').append(b); }
const tick = () => ($('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })); tick(); setInterval(tick, 10000);
