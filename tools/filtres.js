/*
 * Interaction test of the fact-check workspace (/fact-checks) against the local stand-in for Tower (tools/tower-mock.js,
 * test data only): selecting a row (address changes, no reload), search, filters menu, active filter badges, j/k keys,
 * back button, the Discussion tab, the team's status tabs (STAFF=1). Prints the addresses and console errors;
 * screenshots go to tools/captures/ (or OUT=…).
 *   PORT=4402 node tools/filtres.js        SOMBRE=1 STAFF=1 node tools/filtres.js
 */
import path from 'node:path';
import { createRequire } from 'node:module';
if (process.env.STAFF) { process.env.MOCK_PERMS = 'all'; process.env.CONNECTE = '1'; }
const { MOCK_CASES, startTowerMock } = await import('./tower-mock.js');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.env.OUT || new URL('./captures/', import.meta.url).pathname;
const port = Number(process.env.PORT || 4392);
const mock = await startTowerMock();
process.env.TOWER_API_URL = `http://127.0.0.1:${mock.address().port}`;
const { dev } = await import('astro');
const server = await dev({ root: new URL('..', import.meta.url), logLevel: 'warn', server: { port, host: '127.0.0.1' } });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: process.env.SOMBRE ? 'dark' : 'light' });
if (process.env.CONNECTE) await context.addCookies([{ name: 't12a_session', value: 'mock', domain: '127.0.0.1', path: '/' }]);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/status of (401|403|404)/.test(m.text()) && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: path.join(out, `ws-${n}${process.env.STAFF ? '-staff' : ''}${process.env.SOMBRE ? '-sombre' : ''}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const path_ = () => new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash;

await page.goto(`http://127.0.0.1:${port}/fact-checks`, { waitUntil: 'networkidle' });
await page.evaluate(() => { window.__same = true; });
await wait(800);
await page.locator('#case-' + MOCK_CASES[1].id).click(); await wait(800);
console.log('after click:', path_(), 'no reload:', await page.evaluate(() => window.__same === true));
await shot('1-selected');
await page.keyboard.press('j'); await wait(500);
console.log('after j:', path_());
await page.keyboard.press('k'); await wait(300);
console.log('after k:', path_());
await page.goBack(); await wait(600);
console.log('after back:', path_());
await page.goForward(); await wait(400);
// search
const box = page.getByRole('combobox', { name: /Rechercher/ });
await box.fill('chômage'); await wait(900);
console.log('after search:', path_(), '|', (await page.getByText(/résultat/).first().textContent()));
await box.press('Escape'); await wait(900);
console.log('after Esc:', path_());
// filters typed in the search field, as in Discord: suggestions of keys, then of values
await box.click(); await wait(300);
await shot('2a-keys');
await page.getByRole('option', { name: /^verdict:/ }).click(); await wait(300);
await shot('2-filter-menu');
await page.getByRole('option', { name: 'Faux' }).click(); await wait(600);
await box.pressSequentially('verdict:trompeur '); await wait(600);
await box.pressSequentially('type:stat'); await wait(300);
await box.press('Enter'); await wait(600);
await box.press('Backspace'); await wait(600);
console.log('pills:', (await page.getByRole('search').innerText()).replace(/\s+/g, ' '));
await box.press('Escape'); await wait(1000);
console.log('after filters:', path_(), '|', (await page.getByText(/résultat/).first().textContent()));
await shot('3-filtered');
// discussion tab
await page.locator('#case-' + MOCK_CASES[0].id).click(); await wait(600);
await page.getByRole('tab', { name: /Discussion/ }).click(); await wait(1200);
console.log('tab:', path_());
await shot('4-discussion');
if (process.env.STAFF) {
  const field = page.getByRole('combobox', { name: /Rechercher/ });
  await field.click(); await field.press('Backspace'); await field.pressSequentially('statut:instruction '); await wait(1000);
  console.log('staff status:', path_());
  await shot('5-status');
}
await page.reload({ waitUntil: 'networkidle' }); await wait(1000);
console.log('after reload:', path_());
await shot('6-reloaded');
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close(); await server.stop(); mock.close();
