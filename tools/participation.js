/*
 * Clicks through the signed-in features against the local stand-in for Tower (tools/tower-mock.js, test data only):
 * post a message in a discussion (Markdown, a mention), reply, react, moderate (hide, restore, close), then the account
 * screens: sign-in page, ask for a fact-check, settings (profile, sign-in, security, devices, limits, activity), sign out. The session is a moderator (MOCK_MODERATOR=1). Prints what happened and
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
const server = await dev({ root: new URL('..', import.meta.url), logLevel: 'warn', server: { port: Number(process.env.PORT || 4393), host: '127.0.0.1' } });
const base = `http://127.0.0.1:${process.env.PORT || 4393}`;

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/status of (401|403|404)/.test(m.text()) && errors.push(m.text()));
const step = (s) => console.log('·', s);

/* discussion steps (owned by the fact-check pages: a failure here must not hide the account steps below) */
try {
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

} catch (e) {
  console.log('! discussion : étapes interrompues (' + String(e.message).split('\n')[0] + ')');
  await context.addCookies([{ name: 't12a_session', value: 'mock', domain: '127.0.0.1', path: '/' }]);
}

/* sign-in page: visitor, then signed in */
await context.clearCookies();
await page.goto(`${base}/connexion?retour=/demander&error=TWR-AUTH-010`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Se connecter avec une clé d’accès' }).waitFor();
await page.getByText('Ce lien ou cette demande a expiré').waitFor();
await page.getByLabel('Recevoir un lien par e-mail').fill('camille@example.org');
await page.getByRole('button', { name: 'Envoyer le lien' }).click();
await page.getByText('Regardez votre boîte mail').waitFor();
step('connexion : méthodes, erreur ?error= traduite, lien e-mail envoyé');
await page.screenshot({ path: path.join(out, 'participation-connexion.png') });
await context.addCookies([{ name: 't12a_session', value: 'mock', domain: '127.0.0.1', path: '/' }]);
await page.goto(`${base}/connexion`, { waitUntil: 'networkidle' });
await page.getByText('Vous êtes connecté en tant que').waitFor();
step('connexion : déjà connecté, message et lien de retour');

/* ask for a fact-check: a post being checked ("Moi aussi"), then a new one with a reason */
await page.goto(`${base}/demander?post=1850000000000000077`, { waitUntil: 'networkidle' });
await page.getByText('Une vérification de ce post est déjà en cours').waitFor();
await page.getByText(/Il vous reste 4 demandes/).waitFor();
await page.getByRole('button', { name: 'Moi aussi' }).click();
await page.getByText('Votre demande est enregistrée').waitFor();
step('demande : « Moi aussi » sur un post en cours, confirmation (file unique)');
await page.goto(`${base}/demander`, { waitUntil: 'networkidle' });
await page.getByLabel('Lien du post X').fill('https://x.com/quelquun/status/1850000000000000555');
await page.getByText('Ce post n’a pas encore été vérifié').waitFor();
await page.getByLabel('Pourquoi ce post mérite d’être vérifié').fill('Il circule beaucoup.');
await page.getByRole('button', { name: 'Demander la vérification' }).click();
await page.getByText('Votre demande est enregistrée').waitFor();
step('demande : nouveau post avec motif, confirmation');
await page.screenshot({ path: path.join(out, 'participation-demander.png'), fullPage: true });

/* settings: /compte redirects to the profile section; each section loads */
await page.goto(`${base}/compte`, { waitUntil: 'networkidle' });
await page.waitForURL(/\/fact-checks\?parametres=profile/);
if (!(await page.getByRole('dialog', { name: 'Paramètres' }).count())) await page.goto(`${base}/corrections?parametres=profile`, { waitUntil: 'networkidle' });   // /fact-checks not rebuilt yet
const dialog = page.getByRole('dialog', { name: 'Paramètres' });
await dialog.getByText('Identifiant du compte').waitFor();
step('/compte → paramètres, section Profil');
for (const [label, probe] of [['Connexion', 'Méthodes de connexion'], ['Sécurité', 'Session sécurisée'], ['Appareils', 'Appareils connectés'], ['Limites', 'Limites du jour'], ['Activité', 'Activité du compte']]) {
  await dialog.getByRole('button', { name: label }).click();
  await dialog.getByText(probe).first().waitFor();
  step(`paramètres : ${label}`);
}

/* security: the secure session with a TOTP code, then the authenticator app and its recovery codes */
await dialog.getByRole('button', { name: 'Sécurité' }).click();
await dialog.getByRole('button', { name: 'Configurer l’application' }).click();
await page.getByRole('button', { name: 'Utiliser un code de secours' }).click();
await page.getByLabel('Utiliser un code de secours').fill('abcde-fghij');
await page.getByRole('button', { name: 'Ouvrir la session' }).click();
await page.getByRole('dialog', { name: 'Configurer l’application' }).waitFor();
await page.locator('#totp-code').pressSequentially('123456');
await page.getByRole('button', { name: 'Activer l’application' }).click();
await page.getByText('Vos codes de secours').waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, 'participation-codes.png') });
await page.getByRole('button', { name: 'J’ai enregistré mes codes' }).click();
step('sécurité : session sécurisée ouverte avec un code de secours, application activée, dix codes affichés');

/* sign out */
await page.keyboard.press('Escape');
await page.getByRole('dialog').waitFor({ state: 'detached' }).catch(async () => { await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' }); });
await page.locator('[data-sidebar=footer] button').first().click();
await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
await page.waitForURL(/\/fact-checks$/);
step('déconnecté');

if (errors.length) console.log('Erreurs dans la console :\n' + errors.join('\n'));
else console.log('Aucune erreur dans la console.');
await browser.close();
await server.stop();
mock.close();
