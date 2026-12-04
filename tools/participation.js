/*
 * Clicks through the signed-in features against the local stand-in for Tower (tools/tower-mock.js, test data only):
 * post a message in a discussion, reply, report, ask for a fact-check, account page, sign out. Prints what happened and
 * any console error; screenshots go to tools/captures/.
 *
 * Usage: node tools/participation.js
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { MOCK_CASES, startTowerMock } from './tower-mock.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'captures');

const mock = await startTowerMock();
process.env.TOWER_API_URL = `http://127.0.0.1:${mock.address().port}`;
const { dev } = await import('astro');
const server = await dev({ root: new URL('..', import.meta.url), logLevel: 'warn', server: { port: 4393, host: '127.0.0.1' } });
const base = 'http://127.0.0.1:4393';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/status of (401|403|404)/.test(m.text()) && errors.push(m.text()));
const step = (s) => console.log('·', s);

/* visitor: the discussion invites to sign in */
await page.goto(`${base}/fact-checks/${MOCK_CASES[0].id}`, { waitUntil: 'networkidle' });
await page.locator('#discussion').scrollIntoViewIfNeeded();
await page.getByRole('link', { name: 'Se connecter pour participer' }).waitFor();
step('visiteur : « Se connecter pour participer » affiché');

/* signed in */
await context.addCookies([{ name: 't12a_session', value: 'mock', domain: '127.0.0.1', path: '/' }]);
await page.reload({ waitUntil: 'networkidle' });
await page.locator('#discussion').scrollIntoViewIfNeeded();
await page.getByText('Participer à la discussion').waitFor();
step(`connecté : en-tête « ${await page.locator('#nav-account').textContent()} »`);

await page.getByRole('combobox', { name: 'Type de message' }).click();
await page.getByRole('option', { name: 'Élément pour' }).click();
await page.getByLabel('Votre message').fill('Un message de test, avec une source.');
await page.getByLabel('Lien vers une source').fill('https://example.org/source');
await page.getByRole('button', { name: 'Publier' }).click();
await page.getByText('Un message de test, avec une source.').waitFor();
step('message publié et affiché dans le fil');

await page.getByRole('button', { name: 'Répondre' }).first().click();
await page.getByLabel('Votre réponse').fill('Une réponse de test.');
await page.locator('form').filter({ has: page.getByLabel('Votre réponse') }).getByRole('button', { name: 'Répondre' }).click();
await page.getByText('Une réponse de test.').waitFor();
step('réponse publiée sous le premier message');

await page.getByRole('button', { name: 'Signaler' }).first().click();
await page.getByRole('dialog').waitFor();
await page.screenshot({ path: path.join(out, 'participation-signaler.png') });
await page.getByLabel('Hors sujet').click();
await page.getByRole('dialog').getByRole('button', { name: 'Signaler' }).click();
await page.getByText('le message a été signalé').waitFor();
step('signalement envoyé');

await page.getByRole('tab', { name: /Question/ }).click();
step(`onglet « Question » : ${await page.locator('#discussion article, #discussion [data-slot=message-group]').count()} messages visibles`);
await page.locator('#discussion').screenshot({ path: path.join(out, 'participation-discussion.png') });

/* ask for a fact-check of a post being checked */
await page.goto(`${base}/demander?post=1850000000000000077`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Ajouter ma demande' }).click();
await page.getByText('Votre demande est enregistrée.').waitFor();
step('demande de vérification enregistrée');
await page.screenshot({ path: path.join(out, 'participation-demander.png'), fullPage: true });

/* account, then sign out */
await page.goto(`${base}/compte`, { waitUntil: 'networkidle' });
await page.getByText('Vos limites du jour').waitFor();
step('page du compte : limites, méthodes et sessions affichées');
await page.getByRole('button', { name: 'Se déconnecter' }).click();
await page.waitForURL(/\/fact-checks$/);
step(`déconnecté : en-tête « ${await page.locator('#nav-account').textContent()} »`);

if (errors.length) console.log('Erreurs dans la console :\n' + errors.join('\n'));
else console.log('Aucune erreur dans la console.');
await browser.close();
await server.stop();
mock.close();
