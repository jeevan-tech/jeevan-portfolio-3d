// Takes the first picture of the page (public/me/still-*.webp) and the sharing card (public/og.jpg) from the live wall.
// npm run dev, then: npm install --no-save puppeteer-core sharp && node tools/stills.mjs [url]
import p from 'puppeteer-core'; import sharp from 'sharp';
const url = process.argv[2] ?? 'http://localhost:5173/', b = await p.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
async function shot(w, h, dpr, keep = '') {
  const g = await b.newPage(); await g.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await g.setViewport({ width: w, height: h, deviceScaleFactor: dpr }); await g.goto(url, { waitUntil: 'load' });
  await g.addStyleTag({ content: `#nav, .intro, .dialbox, .hero::after { display: none !important; } ${keep}` });
  await g.evaluate(() => { const i = document.getElementById('dial'); i.value = 11; i.dispatchEvent(new Event('input')); }); await g.waitForSelector('#sunlight.up'); await new Promise((k) => setTimeout(k, 1500)); const s = await g.screenshot(); await g.close(); return sharp(s);
}
await (await shot(1600, 900, 1)).webp({ quality: 74, effort: 6 }).toFile('public/me/still-wide.webp');
await (await shot(430, 860, 2)).webp({ quality: 72, effort: 6 }).toFile('public/me/still-phone.webp');
await (await shot(1200, 630, 1)).jpeg({ quality: 86, mozjpeg: true }).toFile('public/og.jpg');
await b.close();
