/*
 * Clicks through the signed-in features against the local stand-in for Tower (tools/tower-mock.js, test data only):
 * post a message in a discussion (Markdown, a mention), reply, react, moderate (hide, restore, close), ask for a fact-check,
 * account page, sign out. The session is a moderator (MOCK_MODERATOR=1). Prints what happened and
 * any console error; screenshots go to tools/captures/.
 *
 * Usage: node tools/participation.js
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
process.env.MOCK_MODERATOR = '1';
const { MOCK_CASES, startTowerMock } = await import('./tower-mock.js');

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

const composer = page.getByLabel('Votre message');
await composer.fill('Un **message** de test, pour ');
await composer.pressSequentially('@No');
await page.getByRole('option', { name: /Nora B\./ }).waitFor();
await composer.press('Enter');
await composer.pressSequentially('merci.');
await page.getByRole('button', { name: 'Publier' }).click();
const posted = page.locator('[data-slot=message-group]').filter({ hasText: 'Un message de test' });
await posted.getByText('@Nora B.').waitFor();
step(`message publié : gras ${await posted.locator('strong').count() === 1 ? 'rendu' : 'NON rendu'}, mention @Nora B. affichée`);

await page.getByRole('button', { name: 'Répondre' }).first().click();
await page.getByLabel('Votre réponse').fill('Une réponse de test.');
await page.locator('form').filter({ has: page.getByLabel('Votre réponse') }).getByRole('button', { name: 'Répondre' }).click();
await page.getByText('Une réponse de test.').waitFor();
step('réponse publiée sous le premier message');

await posted.getByRole('button', { name: 'Réagir' }).click();
await page.getByRole('button', { name: '❤️', exact: true }).click();
await posted.getByRole('button', { name: /❤️ : 1, dont vous/ }).waitFor();
await posted.getByRole('button', { name: /❤️ : 1/ }).click();
await posted.getByRole('button', { name: /❤️/ }).waitFor({ state: 'detached' });
step('réaction ajoutée puis retirée');

await posted.getByRole('button', { name: 'Masquer' }).click();
await page.getByLabel('Motif public').fill('Test de modération');
await page.screenshot({ path: path.join(out, 'participation-masquer.png') });
await page.getByRole('dialog').getByRole('button', { name: 'Masquer' }).click();
await posted.getByText('Message masqué par la modération : Test de modération').waitFor();
await posted.getByRole('button', { name: 'Rétablir' }).click();
await posted.getByText('Message masqué par la modération').waitFor({ state: 'detached' });
step('message masqué puis rétabli');

await page.getByRole('button', { name: 'Fermer la discussion' }).click();
await page.getByLabel('Motif affiché (facultatif)').fill('Trop de messages hors sujet');
await page.getByRole('dialog').getByRole('button', { name: 'Fermer la discussion' }).click();
await page.getByRole('button', { name: 'Rouvrir la discussion' }).waitFor();
await page.locator('#discussion').screenshot({ path: path.join(out, 'participation-discussion.png') });
await page.getByRole('button', { name: 'Rouvrir la discussion' }).click();
await page.getByRole('button', { name: 'Fermer la discussion' }).waitFor();
step('discussion fermée puis rouverte');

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
