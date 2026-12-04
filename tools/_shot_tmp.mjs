/*
 * Screenshots of the server-rendered pages (fact-checks, a post), to check a visual change. Starts `astro dev` in this
 * process, pointed at a local stand-in for Tower (tools/tower-mock.js, test data only) unless REEL=1, which reads the
 * real Tower (api.seat12a.org).
 *
 * Usage:
 *   node tools/pages.js                                  # default pages, 1280×800
 *   node tools/pages.js /fact-checks "/fact-checks?q=chômage"
 *   LARGEUR=390 HAUTEUR=844 node tools/pages.js           # phone size
 *   REEL=1 node tools/pages.js /fact-checks               # the real API
 *   PLEINE=0 ...                                         # only the first screen, not the full page
 *   SOMBRE=1 ...                                         # the computer in dark mode (light by default)
 *   ATTENTE=6000 ...                                     # wait (ms) after loading, e.g. for the X embed
 *   CONNECTE=1 ...                                       # signed in (faux Tower only: a fake session cookie)
 *   STAFF=1 ...                                          # signed in with every permission (implies CONNECTE)
 *   LANGUE=en ...                                        # interface language cookie (default: browser's, i.e. fr)
 *   PORT=4401 ...                                        # dev server port (default 4391), to run several at once
 *
 * Images go to tools/captures/ (ignored by git).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire('/home/user/Website/package.json');
const { chromium } = require('playwright');
const out = '/home/user/Website/tools/captures';
fs.mkdirSync(out, { recursive: true });

let mock = null;
if (process.env.STAFF) { process.env.MOCK_PERMS = 'all'; process.env.CONNECTE = '1'; }
const { MOCK_CASES, startTowerMock } = await import('/home/user/Website/tools/tower-mock.js');
if (!process.env.REEL) {
  mock = await startTowerMock();
  process.env.TOWER_API_URL = `http://127.0.0.1:${mock.address().port}`;
}
const { dev } = await import('astro');
const server = await dev({ root: '/home/user/Website', logLevel: 'warn', server: { port: Number(process.env.PORT || 4391), host: '127.0.0.1' } });
const base = `http://127.0.0.1:${process.env.PORT || 4391}`;

const defaults = ['/fact-checks', `/fact-checks/${MOCK_CASES[0].id}`, `/post/x/${MOCK_CASES[2].post}`, '/post/x/1', '/fact-checks/ffffffff',
  '/corrections', '/connexion', '/compte', `/demander?post=${MOCK_CASES[0].post}`];
const list = process.argv.slice(2).length ? process.argv.slice(2) : defaults;
const width = Number(process.env.LARGEUR || 1280), height = Number(process.env.HAUTEUR || 800);
const full = process.env.PLEINE !== '0';

const browser = await chromium.launch();
const dark = Boolean(process.env.SOMBRE);
const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light' });
if (process.env.CONNECTE && mock) await context.addCookies([{ name: 't12a_session', value: 'mock', domain: '127.0.0.1', path: '/' }]);
if (process.env.LANGUE) await context.addCookies([{ name: 's12a_lang', value: process.env.LANGUE, domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/status of (401|403|404|503)/.test(m.text()) && errors.push(m.text()));
for (const p of list) {
  const res = await page.goto(base + p, { waitUntil: 'networkidle' });
  /* scroll through the page so that islands loaded when visible (client:visible, e.g. the discussion) start */
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
  await page.waitForLoadState('networkidle');
  if (process.env.CLIC) { for (const c of process.env.CLIC.split('|')) { await page.getByRole(c.startsWith('button:') ? 'button' : 'tab', { name: c.replace('button:','') }).first().click(); await page.waitForTimeout(700); } await page.waitForLoadState('networkidle'); }
  if (process.env.ATTENTE) await page.waitForTimeout(Number(process.env.ATTENTE));   // e.g. let the X embed render
  const name = `${process.env.NOM ?? ''}page${p.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}-${width}${dark ? '-sombre' : ''}${process.env.LANGUE ? '-' + process.env.LANGUE : ''}${process.env.STAFF ? '-staff' : ''}.png`;
  await page.screenshot({ path: path.join(out, name), fullPage: full });
  console.log(res?.status(), name);
}
if (errors.length) console.log('Erreurs dans la console :\n' + errors.join('\n'));
await browser.close();
await server.stop();
mock?.close();
