/*
 * A small stand-in for the public API of Tower, for checking the fact-check pages locally (tools/pages.js). It answers
 * the routes the site uses with the shapes of docs/api-tower.md.
 *
 * TEST DATA ONLY: these fact-checks, messages and corrections are made up to fill the layout (taken from the examples
 * of the API documentation). They are never served to visitors: the site reads the real Tower unless TOWER_API_URL
 * points here.
 *
 * Signed-in pages: the browser calls this mock directly, with cookies, like Tower (CORS with credentials). A cookie
 * `t12a_session=mock` (set by tools/pages.js with CONNECTE=1) stands for a session; there is no real sign-in.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/* Extra routes live in tools/mock/<area>.js, one file per area of the site, each exporting
   `export default async function handle({ req, url, p, method, me, perms, send, error, body }) { ... }`:
   return true when it answered, anything else to let the next one try. `body()` reads the JSON body.
   `perms` = the session's permissions. MOCK_PERMS=all gives the session every permission (a staff owner). */
const MOCK_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'mock');
const MODULES = await Promise.all((fs.existsSync(MOCK_DIR) ? fs.readdirSync(MOCK_DIR) : []).filter((f) => f.endsWith('.js')).sort()
  .map(async (f) => (await import(pathToFileURL(path.join(MOCK_DIR, f)).href)).default));
export const ALL_PERMISSIONS = ['cases:read_public','cases:read','cases:create','cases:contribute','cases:review','cases:respond','cases:decide','cases:publish','queue:manage','factcheck:ai_request','claim_groups:manage','reference_facts:write','reference_facts:validate','discussions:read','discussions:post','discussions:moderate','users:read','users:restrict','users:manage','users:ban','roles:manage','permissions:manage_others','permissions:manage_self','hierarchy:bypass','registry:read','registry:write','watchlist:read','watchlist:write','badges:read_public','badges:submit','badges:read','badges:manage','usage:read','quotas:manage','errors:read','errors:manage','audit:read','ops:execute'];

const day = (d, h = 10) => `2026-11-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`;
const route = (d) => [
  { status: 'received', at: day(d, 8) }, { status: 'in_review', at: day(d, 9) },
  { status: 'validated', at: day(d, 11) }, { status: 'published', at: day(d, 12) },
].map((t) => ({ ...t, from_status: null, actor: null, reason: null }));

const RAW = [
  ['Le chômage a doublé en un an', 'false', 'statistic', ['FR'], 'necessary', ['missing_baseline', 'cherry_picking'], 24, 'current'],
  ['Le président a déclaré la guerre au café', 'misleading', 'quote', ['US'], 'necessary', ['quote_integrity'], 23, 'current'],
  ['Cette photo de manifestation a été prise hier à Paris', 'false', 'historical_fact', ['FR'], 'necessary', ['recycled_media'], 22, 'current'],
  ['Les prix de l’électricité ont augmenté de 10 % au 1er août', 'mostly_true', 'statistic', ['FR'], 'useful', ['scope'], 21, 'current'],
  ['La loi interdit désormais de filmer la police', 'misleading', 'legal_text', ['FR'], 'necessary', ['misrepresented_source', 'definition'], 20, 'current'],
  ['Le Parlement européen a voté la fin des voitures thermiques en 2035', 'true', 'legal_text', ['EU'], 'useful', ['procedure'], 19, 'current'],
  ['Ce médicament guérit la maladie en trois jours', 'unverifiable', 'causal', ['INT'], 'necessary', ['scientific_uncertainty'], 18, 'expired'],
  ['La ville a fermé toutes ses piscines cet été', 'false', 'record', ['BE'], 'necessary', ['outdated'], 17, 'superseded'],
];
const CASES = RAW.map(([title, veracity, claim_type, jurisdictions, context_need, context_types, d, state], i) => {
  const post = String(1850000000000000042n + BigInt(i));
  const id = `${(0x8629aa50 + i).toString(16)}-5f7e-466b-a483-ae5350be5b${String(80 + i).padStart(2, '0')}`;
  return {
    short_id: id.slice(0, 8), public_id: id,
    kind: 'fact_check', title, platform: 'x', x_post_id: post, external_id: post,
    url: `https://x.com/i/status/${post}`, published_url: `https://x.com/seat12a/status/${1850000000000000901n + BigInt(i)}`,
    published_at: day(d, 12), created_at: day(d, 8), updated_at: day(d, 12), claim_type, claim_lang: i === 1 ? 'en' : 'fr',
    jurisdictions, veracity, context_need, verdict_state: state, status: null, priority: null, assigned_to: null,
    _context_types: context_types, _day: d,
  };
});
const publicFields = ({ _context_types, _day, ...c }) => c;

function details(c) {
  return {
    ...publicFields(c),
    content: { platform: 'x', external_id: c.external_id, url: c.url, lang: c.claim_lang },
    claim: { text: c.title, lang: 'fr', text_fr: c.title, claim_type: c.claim_type, subject: c.claim_type === 'quote' ? 'Président des États-Unis' : null, place: null, period_start: c.claim_type === 'statistic' ? '2025-10-01' : null, period_end: c.claim_type === 'statistic' ? '2026-09-30' : null, jurisdictions: c.jurisdictions },
    verdict: { id: '208f911a-fc06-4172-8ce5-62acaae46b75', veracity: c.veracity, context_need: c.context_need, context_types: c._context_types, validated_at: day(c._day, 11), expires_at: null, state: c.verdict_state },
    note: {
      lang: 'fr',
      text: 'Le taux de chômage est stable depuis 2023, autour de 7,4 %. Le chiffre qui circule compare deux indicateurs différents : les inscrits à France Travail d’une catégorie, et le taux mesuré par l’Insee.',
      fact_sheet: 'Données de test pour la mise en page.\n\nUn deuxième paragraphe, plus long, pour voir comment la fiche détaillée se lit quand elle fait plusieurs lignes et qu’elle explique la méthode du calcul, les sources consultées et les limites de la vérification.',
      machine_translated: c.claim_lang === 'en',
      links: ['https://www.insee.fr/fr/statistiques/serie/001688526', 'https://dares.travail-emploi.gouv.fr/donnees/demandeurs-demploi-inscrits-a-france-travail', 'https://example.org/'],
    },
    posts_count: 3,
    timeline: route(c._day),
    internal: null,
  };
}

/* ---------- discussion, corrections, accounts ---------- */
const at = (d, h, m = 0) => `2026-11-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`;
const msg = (id, o) => ({
  id: `5d1c0000-0000-4000-8000-0000000000${String(id).padStart(2, '0')}`, parent_id: null, body: '', lang: 'fr', ai_assisted: false,
  author_id: '900', author_name: 'Camille D.', mentions: [], case_mentions: [], status: 'visible', moderation_reason: null, reactions: [],
  created_at: at(25, 9), ...o,
});
const MESSAGES = {};
MESSAGES[CASES[0].short_id] = [
  msg(1, { body: 'Le chiffre de **France Travail** compte-t-il les personnes en formation ?', created_at: at(25, 9, 12),
    reactions: [{ emoji: '🤔', count: 3, mine: false }, { emoji: '👀', count: 1, mine: true }] }),
  msg(2, { parent_id: msg(1).id, author_id: '7', author_name: 'Équipe de test', mentions: ['900'], body: '<@900> Non : la catégorie A ne les compte pas. C’est l’une des raisons pour lesquelles les deux chiffres diffèrent.', created_at: at(25, 10, 3),
    reactions: [{ emoji: '👍', count: 4, mine: true }] }),
  msg(3, { author_id: '901', author_name: 'Nora B.', case_mentions: [CASES[1].short_id], body: `La série de l’Insee montre un taux stable sur un an :\n\n- [série 001688526](https://www.insee.fr/fr/statistiques/serie/001688526)\n- voir aussi <#${CASES[1].short_id}>`, created_at: at(25, 11, 40) }),
  msg(4, { author_id: '902', author_name: 'Hugo L.', body: 'La comparaison mélange un trimestre et une moyenne annuelle ?', created_at: at(25, 14, 5), ai_assisted: true }),
  msg(5, { author_id: '904', author_name: 'Léo P.', body: null, status: 'hidden', moderation_reason: 'attaque contre une personne', created_at: at(26, 10) }),
];
const CLOSURES = {};
const thread = (id) => ({ case: id, closed: !!CLOSURES[id], closed_until: null, reason: CLOSURES[id]?.reason ?? null, messages: MESSAGES[id] ?? [] });
const findMessage = (id) => Object.values(MESSAGES).flat().find((x) => x.id === id);
const CORRECTIONS = [
  { id: 'c0c0c0c0-0000-4000-8000-000000000001', case: CASES[1].short_id, version: 2, kind: 'clarification', reason: 'La note précise que la phrase citée vient d’une interview et non d’un discours.', previous_veracity: 'misleading', veracity: 'misleading', date: at(24, 15) },
  { id: 'c0c0c0c0-0000-4000-8000-000000000002', case: CASES[3].short_id, version: 2, kind: 'verdict_change', reason: 'Le décret publié le 22 novembre confirme une hausse de 10 % : le verdict passe de « Trompeur » à « Plutôt vrai ».', previous_veracity: 'misleading', veracity: 'mostly_true', date: at(23, 11) },
];
const STAFF = process.env.MOCK_PERMS === 'all';
const MODERATOR = STAFF || process.env.MOCK_MODERATOR === '1';   // the session gets discussions:moderate
const ME = { id: '900', display_name: 'Camille D.', status: 'active', discord_id: null, is_owner: STAFF, rank: 0, roles: [], allowed: [], denied: [],
  effective_permissions: STAFF ? ALL_PERMISSIONS : ['discussions:read', 'discussions:post', 'cases:create', 'cases:read_public', ...(MODERATOR ? ['discussions:moderate'] : [])], restricted_until: null, created_at: at(2, 10),
  actor_permissions: STAFF ? ALL_PERMISSIONS : ['discussions:read', 'discussions:post', 'cases:create', 'cases:read_public', ...(MODERATOR ? ['discussions:moderate'] : [])] };
export { CASES as MOCK_CASE_ROWS, ME as MOCK_ME, details as mockDetails, publicFields as mockPublicFields };
const signedIn = (req) => /(?:^|;\s*)t12a_session=mock/.test(req.headers.cookie ?? '');
const readBody = (req) => new Promise((resolve) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } }); });

function search(qs) {
  const q = (qs.get('q') ?? '').toLowerCase(), ver = qs.getAll('veracity'), type = qs.get('claim_type'), juris = qs.get('jurisdiction');
  let items = CASES.filter((c) => (!q || c.title.toLowerCase().includes(q)) && (!ver.length || ver.includes(c.veracity))
    && (!type || c.claim_type === type) && (!juris || c.jurisdictions.includes(juris.toUpperCase()))
    && (!qs.get('since') || c.published_at >= qs.get('since')) && (!qs.get('until') || c.published_at < qs.get('until')));
  if (qs.get('sort') === 'oldest') items = [...items].reverse();
  return items;
}
function count(items, key) {
  const out = {};
  for (const c of items) for (const v of [].concat(c[key] ?? [])) out[v] = (out[v] ?? 0) + 1;
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
}

export function startTowerMock(port = 0) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://mock');
    const cors = req.headers.origin ? { 'access-control-allow-origin': req.headers.origin, 'access-control-allow-credentials': 'true', vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...cors, 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' });
      return res.end();
    }
    const send = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...cors, ...headers }); res.end(body === undefined ? '' : JSON.stringify(body)); };
    const error = (status, code) => send(status, { error: { code, message: code, details: {}, request_id: 'mock' } });
    const p = url.pathname;
    let parsed;
    const ctx = { req, url, p, method: req.method, me: signedIn(req), perms: signedIn(req) ? ME.actor_permissions : [], send, error,
      body: async () => (parsed ??= await readBody(req)) };
    for (const handle of MODULES) if ((await handle(ctx)) === true) return;
    if (p === '/v1/auth/session') return signedIn(req) ? send(200, { account_id: ME.id, session_id: '41', channel: 'web', secure: false, secure_factor: null, critical_dormant: [] }) : error(401, 'TWR-AUTH-007');
    if (p === '/v1/cases/search') {
      const all = search(url.searchParams), per = Number(url.searchParams.get('per_page') ?? 20), page = Number(url.searchParams.get('page') ?? 1);
      return send(200, { items: all.slice((page - 1) * per, page * per).map(publicFields), page, per_page: per, total: all.length, pages: Math.ceil(all.length / per) });
    }
    if (p === '/v1/cases/stats') {
      const all = search(url.searchParams);
      return send(200, { total: all.length, by_kind: count(all, 'kind'), by_veracity: count(all, 'veracity'), by_claim_type: count(all, 'claim_type'), by_lang: count(all, 'claim_lang'), by_jurisdiction: count(all, 'jurisdictions'), by_status: null, interval: 'month', timeline: [{ period: '2026-11-01', count: all.length }], generated_at: new Date().toISOString() });
    }
    const me = signedIn(req);
    const post = req.method === 'POST';

    /* accounts and sessions */
    if (p === '/v1/auth/providers') return send(200, { methods: ['passkey', 'email', 'discord'] });
    if (p === '/v1/auth/email' && post) return send(202, { status: 'sent' });
    if (p === '/v1/me') return me ? send(200, ME) : error(403, 'TWR-AUTH-005');
    if (!me && /^\/v1\/(me\/|auth\/(methods|sessions|logout|session))/.test(p)) return error(401, 'TWR-AUTH-007');
    if (p === '/v1/me/quotas') return send(200, { items: [
      { quota: 'cases.create', limit: 5, used: 1, remaining: 4, resets_at: '2026-12-05T00:00:00Z' },
      { quota: 'discussions.post', limit: 50, used: 3, remaining: 47, resets_at: '2026-12-05T00:00:00Z' },
    ] });
    if (p === '/v1/auth/methods') return send(200, [{ kind: 'email', id: '1', label: 'camille@example.org', created_at: at(2, 10) }, { kind: 'passkey', id: '2', label: null, created_at: at(3, 18) }]);
    if (p === '/v1/auth/sessions') return send(200, [
      { id: '41', kind: 'web', method: 'passkey', factor: null, client_id: null, user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', created_at: at(30, 9), last_seen_at: '2026-12-04T09:30:00Z', expires_at: '2026-12-30T09:00:00Z', current: true },
      { id: '38', kind: 'web', method: 'email', factor: null, client_id: null, user_agent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', created_at: at(20, 9), last_seen_at: at(28, 21), expires_at: '2026-12-20T09:00:00Z', current: false },
    ]);
    if (p === '/v1/auth/logout' && post) return send(204, undefined, { 'set-cookie': 't12a_session=; Max-Age=0; Path=/' });

    /* fact-check state of a post, requests */
    if (p === '/v1/factcheck/status') {
      const ext = url.searchParams.get('external_id') ?? '', c = CASES.find((x) => x.external_id === ext);
      if (c) return send(200, { status: 'verified', case: c.short_id, veracity: null });
      return send(200, { status: ext.endsWith('77') ? 'in_progress' : 'unverified', case: null, veracity: null });
    }
    if (p === '/v1/cases' && post) {
      if (!me) return error(401, 'TWR-AUTH-007');
      const b = await readBody(req);
      return send(201, { short_id: 'abcd1234', public_id: 'abcd1234-0000-4000-8000-000000000000', kind: b.kind, status: 'requested', x_post_id: b.x_post_id, title: null, priority: 0, assigned_to: null, published_url: null, version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }

    /* corrections and the verdict of the instruction circuit */
    if (p === '/v1/corrections') return send(200, CORRECTIONS);
    let m = p.match(/^\/v1\/cases\/([^/]+)\/verdict$/);
    if (m) {
      const c = CASES.find((x) => x.short_id === m[1] || x.public_id === m[1]);
      if (!c) return error(404, 'TWR-DOS-001');
      const corr = CORRECTIONS.find((x) => x.case === c.short_id);
      return send(200, { case: c.short_id, open: null, reviews: [], premortem_suggested: false, under_investigation: false,
        published: corr ? { public_id: 'v', version: corr.version, status: 'published', veracity: corr.veracity, published_at: corr.date, correction_kind: corr.kind, correction_reason: corr.reason } : null });
    }

    /* discussions */
    m = p.match(/^\/v1\/cases\/([^/]+)\/discussion(\/messages|\/closure)?$/);
    if (m) {
      const c = CASES.find((x) => x.short_id === m[1] || x.public_id === m[1]);
      if (!c) return error(404, 'TWR-DOS-001');
      if (!m[2]) {
        const t = thread(c.short_id);
        return send(200, { ...t, messages: t.messages.map((x) => (x.status === 'visible' || MODERATOR && me ? x : { ...x, body: null, mentions: [], case_mentions: [], reactions: [] })) });
      }
      if (!me) return error(401, 'TWR-DSC-012');
      const b = await readBody(req);
      if (m[2] === '/closure') {
        if (!MODERATOR) return error(403, 'TWR-AUTH-005');
        if (b.closed) CLOSURES[c.short_id] = { reason: b.reason ?? null }; else delete CLOSURES[c.short_id];
        return send(200, { closed: !!b.closed, until: null, reason: b.reason ?? null });
      }
      if (CLOSURES[c.short_id] && !MODERATOR) return error(409, 'TWR-DSC-003');
      if (!b.body?.trim() || b.body.length > 4000 || !/^[a-z]{2}$/.test(b.lang ?? '') || Object.keys(b).some((k) => !['body', 'lang', 'parent_id', 'ai_assisted'].includes(k))) return error(422, 'TWR-DSC-001');
      const list = (MESSAGES[c.short_id] ??= []);
      const root = b.parent_id ? list.find((x) => x.id === b.parent_id) : null;
      if (b.parent_id && (!root || root.status !== 'visible')) return error(422, 'TWR-DSC-005');
      const people = [...b.body.matchAll(/<@(\d+)>/g)].map((x) => x[1]).filter((x) => list.some((y) => y.author_id === x) || x === ME.id);
      const cases = [...b.body.matchAll(/<#([0-9a-f]{6,8})>/gi)].map((x) => x[1].toLowerCase()).filter((x) => CASES.some((y) => y.short_id === x));
      const created = msg(50 + list.length, { body: b.body, lang: b.lang, ai_assisted: !!b.ai_assisted, parent_id: root ? (root.parent_id ?? root.id) : null,
        author_id: ME.id, author_name: ME.display_name, mentions: [...new Set(people)], case_mentions: [...new Set(cases)], created_at: new Date().toISOString() });
      list.push(created);
      return send(201, { id: created.id, parent_id: created.parent_id, mentions: created.mentions, case_mentions: created.case_mentions, created_at: created.created_at });
    }
    m = p.match(/^\/v1\/discussion\/messages\/([^/]+)\/reactions\/([^/]+)$/);
    if (m) {
      if (!me) return error(401, 'TWR-DSC-012');
      const x = findMessage(m[1]), emoji = decodeURIComponent(m[2]);
      if (!x || x.status !== 'visible') return error(404, 'TWR-DSC-002');
      const r = x.reactions.find((y) => y.emoji === emoji);
      if (req.method === 'PUT' && !r?.mine) {
        if (r) { r.count += 1; r.mine = true; } else if (x.reactions.length >= 20) return error(409, 'TWR-DSC-014'); else x.reactions.push({ emoji, count: 1, mine: true });
      } else if (req.method === 'DELETE' && r?.mine) {
        r.count -= 1; r.mine = false;
        x.reactions = x.reactions.filter((y) => y.count > 0);
      }
      return send(200, x.reactions);
    }
    m = p.match(/^\/v1\/discussion\/messages\/([^/]+)\/(hide|restore)$/);
    if (m && post) {
      if (!me) return error(401, 'TWR-DSC-012');
      if (!MODERATOR) return error(403, 'TWR-AUTH-005');
      const x = findMessage(m[1]);
      if (!x) return error(404, 'TWR-DSC-002');
      const b = await readBody(req);
      x.status = m[2] === 'hide' ? 'hidden' : 'visible'; x.moderation_reason = m[2] === 'hide' ? b.reason : null;
      return send(200, { id: x.id, status: x.status, moderation_reason: x.moderation_reason });
    }

    m = p.match(/^\/v1\/cases\/([^/]+)\/details$/);
    if (m) {
      if (!/^(?:[0-9a-f]{8,32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(m[1])) return error(422, 'TWR-GEN-001');
      const c = CASES.find((x) => x.short_id === m[1] || x.public_id === m[1]);   // exact match, never by prefix
      return c ? send(200, details(c)) : error(404, 'TWR-DOS-001');
    }
    m = p.match(/^\/v1\/content\/x\/(\d+)\/verdict$/);
    if (m) {
      const c = CASES.find((x) => x.external_id === m[1] && x.verdict_state === 'current');
      if (!c) return error(404, 'TWR-FCK-013');
      const d = details(c);
      return send(200, { platform: 'x', external_id: c.external_id, url: c.url, lang: 'fr', claims: [{ text: c.title, lang: 'fr', veracity: c.veracity, context_need: c.context_need, context_types: c._context_types, validated_at: d.verdict.validated_at, note: d.note, inherited: m[1].endsWith('3') ? { rule: 'identical_signature', origin_verdict_id: 'x', origin_url: 'https://x.com/i/status/1850000000000000001' } : null }] });
    }
    return error(404, 'TWR-GEN-002');
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

export const MOCK_CASES = CASES.map((c) => ({ id: c.short_id, uuid: c.public_id, post: c.external_id }));
