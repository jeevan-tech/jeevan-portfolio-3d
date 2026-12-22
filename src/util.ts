// Shared with the page itself, so nothing here may import three.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const hyd = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date()).map((q) => [q.type, +q.value])); return { h: p.hour % 24, m: p.minute, s: p.second }; };
