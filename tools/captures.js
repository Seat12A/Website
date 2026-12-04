/*
 * Screenshots of the home page at chosen points of the flight, to check a visual change.
 * With PORT=<n>, it uses an `astro dev` server already running on that port (no build needed, nothing shared);
 * otherwise it serves the built site (dist/) on a local port, so run `npm run build` first.
 *
 * Usage:
 *   npm run build && node tools/captures.js            # default points, 1280×800
 *   node tools/captures.js 0 0.2 0.55 1                # chosen points (0 = on the ground, 1 = arrival)
 *   LARGEUR=390 HAUTEUR=844 node tools/captures.js 0 0.55   # phone size
 *   PORT=4406 MOBILE=1 DPR=3 LARGEUR=390 HAUTEUR=844 node tools/captures.js 0 0.55   # real phone emulation (touch, DPR 3)
 *   LANGUE=en, PREFIXE=avant- (file name prefix), REDUIT=1 (reduced motion: frozen clock, for pixel comparisons), SOMBRE is not needed (the home page is always dark)
 *
 * Images go to tools/captures/ (ignored by git). WebGL runs on SwiftShader (software): slow but faithful.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const here = path.dirname(fileURLToPath(import.meta.url));
/* with the Vercel adapter, the static pages are in dist/client (the server-rendered ones need tools/pages.js) */
const devPort = process.env.PORT ? Number(process.env.PORT) : 0;
const dist = [path.resolve(here, '../dist/client'), path.resolve(here, '../dist')].find((d) => fs.existsSync(path.join(d, 'index.html'))) ?? path.resolve(here, '../dist');
const out = path.resolve(here, 'captures');

if (!devPort && !fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html is missing: run `npm run build` first.');
  process.exit(1);
}

const points = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const flight = points.length ? points : [0, 0.1, 0.16, 0.265, 0.42, 0.55, 0.64, 0.73, 0.82, 0.9, 1];
const width = Number(process.env.LARGEUR || 1280), height = Number(process.env.HAUTEUR || 800);
fs.mkdirSync(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(dist, url === '/' ? 'index.html' : url);
  if (!file.startsWith(dist) || !fs.existsSync(file)) file = path.join(dist, '404.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
if (!devPort) await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = devPort ? `http://127.0.0.1:${devPort}/` : `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const mobile = process.env.MOBILE === '1';
const context = await browser.newContext({
  viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR || 1),
  ...(process.env.REDUIT === '1' ? { reducedMotion: 'reduce' } : {}),   /* fixed time: two runs can be compared pixel by pixel */
  ...(mobile ? { isMobile: true, hasTouch: true } : {}),
});
if (process.env.LANGUE) await context.addCookies([{ name: 's12a_lang', value: process.env.LANGUE, url: base }]);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(base);
await page.waitForTimeout(1500);
/* wait for the window blind of the arrival to be gone (intro.js) */
await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 60000 });
for (const f of flight) {
  await page.evaluate((x) => window.seat12a.goTo(x), f);
  await page.waitForTimeout(Number(process.env.ATTENTE || 700));
  const name = `${process.env.PREFIXE || ''}vol-${String(f).replace('.', '_')}.png`;
  await page.screenshot({ path: path.join(out, name) });
  console.log('capturé', name);
}
console.log(errors.length ? 'erreurs : ' + errors.join(' | ') : 'aucune erreur');
await browser.close();
if (!devPort) server.close();
