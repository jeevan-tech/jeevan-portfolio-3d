// Runs the project's own API routes in the page. The database, the webcam and the IP lookup are stand-ins, so nothing about the visitor is read or sent.
const routes = import.meta.glob(['../../.src/attendance-app/src/app/api/**/route.ts', '!**/cron/**'], { eager: true }) as Record<string, Record<string, (r: Request) => Promise<Response>>>;
const table = Object.fromEntries(Object.entries(routes).map(([k, v]) => [k.replace(/^.*\/app\/api/, '/api').replace('/route.ts', ''), v]));
const real = window.fetch.bind(window);
window.fetch = async (input: any, init?: RequestInit) => {
  const url = String(input?.url ?? input);
  if (url.includes('api.ipify.org')) return Response.json({ ip: '203.0.113.24' }); // reserved documentation address
  if (url.startsWith('/api/')) { const h = table[url.split('?')[0]]?.[init?.method ?? 'GET']; const { cache: _c, ...rest } = init ?? {}; return h ? h(new Request(new URL(url, location.origin), rest)) : new Response('{"success":false}', { status: 404 }); }
  return real(input, init);
};
const cam = document.createElement('canvas'); cam.width = 640; cam.height = 480;
const draw = () => {
  const x = cam.getContext('2d')!, t = performance.now() / 1000, y = Math.sin(t * 1.3) * 4, blink = t % 4 < 0.14;
  x.fillStyle = '#27364f'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#34496b'; x.fillRect(60, 50, 150, 190); x.fillRect(440, 50, 150, 190);
  x.fillStyle = '#3f6fb5'; x.beginPath(); x.ellipse(320, 500 + y, 190, 150, 0, 0, 7); x.fill();
  x.fillStyle = '#b97a52'; x.fillRect(285, 310 + y, 70, 70); x.fillStyle = '#cc8a5f'; x.beginPath(); x.ellipse(320, 235 + y, 84, 104, 0, 0, 7); x.fill();
  x.fillStyle = '#17181d'; x.beginPath(); x.ellipse(320, 160 + y, 94, 56, 0, Math.PI, 0); x.fill(); x.fillRect(226, 158 + y, 188, 18);
  x.fillStyle = '#17181d'; for (const s of [-34, 34]) { x.beginPath(); x.ellipse(320 + s, 232 + y, 9, blink ? 1.5 : 10, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#7d3f2c'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(320, 268 + y, 30, 0.35, Math.PI - 0.35); x.stroke();
  x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 440, 640, 40); x.fillStyle = '#fff'; x.font = '20px system-ui'; x.fillText('Sample camera. Your own camera stays off.', 18, 467);
};
draw(); setInterval(draw, 66);
Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => cam.captureStream(15) } });
