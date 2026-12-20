// Sends every /api call to the project's own Python backend, running in a Web Worker (Pyodide + SQLite).
(() => {
  const w = new Worker('./worker.js', { type: 'module' }), wait = new Map(); let n = 0;
  const boot = document.getElementById('boot'), msg = document.getElementById('bootmsg');
  const call = (m) => new Promise((res) => { wait.set(++n, res); w.postMessage({ ...m, id: n }); });
  w.onmessage = ({ data }) => {
    if (data.step) { msg.textContent = data.step; boot.style.setProperty('--p', data.p + '%'); }
    if (data.error) { msg.textContent = 'Python could not start here: ' + data.error; return; }
    if (data.ready) start();
    if (data.id) { wait.get(data.id)(data); wait.delete(data.id); }
  };
  const real = window.fetch.bind(window);
  window.fetch = async (url, init = {}) => {
    const u = String(url.url || url); if (!u.startsWith('/api/')) return real(url, init);
    const r = await call({ method: init.method || 'GET', path: u, body: init.body || '', auth: (init.headers || {}).Authorization || null });
    return new Response(r.payload, { status: r.status, headers: { 'Content-Type': 'application/json' } });
  };
  async function start() {
    msg.textContent = 'Creating a guest account';
    const pw = 'Aa1!' + crypto.randomUUID();
    const r = await (await fetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'guest@example.com', name: 'Guest', password: pw }) })).json();
    localStorage.setItem('apexhire.token', r.token);
    for (const s of ['listen', 'avatar', 'rounds', 'app']) await new Promise((ok) => { const e = document.createElement('script'); e.src = `./${s}.js`; e.onload = ok; document.body.append(e); });
    boot.remove();
  }
})();
