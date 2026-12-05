/*
 * Mock routes for the sources screens: registry, per-country registers, watchlist, badges.
 * TEST DATA ONLY. Public institutions and media are used for the registry so the screens look real; every tier, note,
 * account, request and report below is invented for layout checks and says nothing about the real registry.
 * Badge row shapes are a guess (the OpenAPI schema types them only as `object`): nested `account`, as in events.md.
 */
const need = (perms, p) => perms.includes(p);
const iso = (d, h = 9) => `2026-11-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`;

const ENTRY = (id, domain, publisher, tier, kind, country, extra = {}) => ({
  id: String(id), domain, publisher, tier, kind, country, reason: 'Initial list (test data)', origin: 'seed', version: 1, aliases: [], qid: null,
  controlled_by: null, controlled_by_qid: null, controlled_by_aliases: [], control_origin: null, statutory_independence: false, independence_basis: null,
  active: true, updated_by: 'staff:1@intercom', updated_at: iso(20), reviewed_at: null, ...extra,
});
const REGISTRY = [
  ENTRY(1, 'insee.fr', 'Institut national de la statistique et des études économiques', 'primary', 'statistics_office', 'FR', { qid: 'Q156616', aliases: ['Insee'], statutory_independence: true, independence_basis: 'ess_peer_review', version: 3, reason: 'Peer review of the European Statistical System (test)' }),
  ENTRY(2, 'legifrance.gouv.fr', 'Légifrance', 'primary', 'government', 'FR', { qid: 'Q1353366', controlled_by: 'Gouvernement de la France', controlled_by_qid: 'Q6465', control_origin: 'wikidata' }),
  ENTRY(3, 'europarl.europa.eu', 'Parlement européen', 'primary', 'government', 'EU', { qid: 'Q8889' }),
  ENTRY(4, 'eurostat.ec.europa.eu', 'Eurostat', 'primary', 'statistics_office', 'EU', { qid: 'Q166747', statutory_independence: true, independence_basis: 'statute' }),
  ENTRY(5, 'who.int', 'Organisation mondiale de la santé', 'primary', 'government', 'INT', { qid: 'Q7817', aliases: ['OMS', 'WHO'] }),
  ENTRY(6, 'lemonde.fr', 'Le Monde', 'secondary', 'media', 'FR', { qid: 'Q12461', controlled_by: 'Groupe Le Monde', controlled_by_qid: 'Q3113146', control_origin: 'team', version: 2, reason: 'Corrected owner (test)' }),
  ENTRY(7, 'afp.com', 'Agence France-Presse', 'secondary', 'news_agency', 'FR', { qid: 'Q40464', aliases: ['AFP'] }),
  ENTRY(8, 'bls.gov', 'Bureau of Labor Statistics', 'primary', 'statistics_office', 'US', { qid: 'Q1064106', statutory_independence: true, independence_basis: 'imf_sdds' }),
  ENTRY(9, 'destatis.de', 'Statistisches Bundesamt', 'primary', 'statistics_office', 'DE', { qid: 'Q267304', statutory_independence: true, independence_basis: 'ess_peer_review' }),
  ENTRY(10, 'example-blog.test', 'Blog de test', 'tertiary', 'other', null, { active: false, version: 4, reason: 'Deactivated: not a source (test)' }),
  ENTRY(11, 'bbc.co.uk', 'BBC', 'secondary', 'media', 'GB', { qid: 'Q9531' }),
  ENTRY(12, 'reuters.com', 'Reuters', 'secondary', 'news_agency', 'GB', { qid: 'Q130879' }),
];
const HISTORY = {};
const hist = (e, change, reason) => (HISTORY[e.id] ??= []).push({ version: e.version, change, reason, changed_by: 'staff:900@web', created_at: new Date().toISOString(), snapshot: {} });
for (const e of REGISTRY) {
  HISTORY[e.id] = [{ version: 1, change: 'created', reason: e.reason, changed_by: 'system:seed', created_at: iso(10), snapshot: {} }];
  for (let v = 2; v <= e.version; v++) HISTORY[e.id].push({ version: v, change: e.active || v < e.version ? 'updated' : 'deactivated', reason: 'Test revision ' + v, changed_by: 'staff:7@intercom', created_at: iso(10 + v), snapshot: {} });
}

const COUNTRY = { FR: {
  sources: [
    { id: 's1', country: 'FR', source_type: 'statistics', key: 'insee', adapter: 'insee', domain: 'insee.fr', name: 'Insee, séries chronologiques', tier: 'primary', notes: null, active: true, version: 1, updated_by: 'staff:7@intercom' },
    { id: 's2', country: 'FR', source_type: 'law', key: 'legifrance.gouv.fr', adapter: null, domain: 'legifrance.gouv.fr', name: 'Légifrance', tier: 'primary', notes: 'Test note', active: true, version: 2, updated_by: 'staff:7@intercom' },
  ],
  'legal-portals': [
    { id: 'p1', country: 'FR', name: 'Légifrance', url: 'https://www.legifrance.gouv.fr/', domain: 'legifrance.gouv.fr', eli: true, access: 'open', adapter: 'legifrance', notes: null, active: true, version: 1, updated_by: 'staff:7@intercom' },
  ],
  elections: [
    { id: 'e1', country: 'FR', kind: 'presidential', name: 'Élection présidentielle (test)', first_round: '2027-04-11', second_round: '2027-04-25', source_url: 'https://www.interieur.gouv.fr/', notes: null, version: 1, updated_by: 'staff:7@intercom' },
  ] } };
const KEYS = { sources: ['source_type', 'key'], 'legal-portals': ['url'], elections: ['kind', 'first_round'] };

const WATCHED = [
  ['1001', 'x', 'elected_official', 80, true, 'Test account'], ['1002', 'x', 'journalist', 40, true, null], ['1003', 'x', 'political_party', 60, false, 'Paused during the test'],
  [null, 'x', 'public_figure', 0, true, 'Added by handle, waiting for the radar'], ['did:plc:test123', 'bluesky', 'minister', 50, true, null], ['1006', 'x', 'media_outlet', 30, true, null],
].map(([external_id, platform, category, priority, active, note], i) => ({ public_id: `00000000-0000-4000-8000-00000000000${i + 1}`, platform, external_id, handle: external_id ? (i % 2 ? null : `test_${i}`) : 'pending_handle', category, priority, active, note, version: 1 }));

const CATEGORIES = [
  { category: 'institutional', color: '#F46600', color_dark: '#FF6A00', rank: 1 }, { category: 'media', color: '#EA00FF', color_dark: '#EE33FF', rank: 2 },
  { category: 'expert', color: '#16A34A', color_dark: '#16A34A', rank: 3 }, { category: 'organization', color: '#E30B5C', color_dark: '#E30B5C', rank: 4 },
  { category: 'verified', color: '#335CFF', color_dark: '#6D8AFF', rank: 5 },
];
const BADGE = (id, label, category, status, source, extra = {}) => ({ public_id: `b${id}`, account: { platform: 'x', external_id: String(id), handle: null }, status, category, label, logo_url: null, expertise: null, note: null, source, wikidata_qid: null, granted_by: 'staff:7@intercom', ended_by: null, end_reason: null, version: 1, updated_at: iso(20 + (id % 5)), ...extra });
const BADGES = [
  BADGE(2001, 'Ministère de test', 'institutional', 'active', 'wikidata', { wikidata_qid: 'Q1', logo_url: null }),
  BADGE(2002, 'Journal de test', 'media', 'active', 'manual', { version: 2 }),
  BADGE(2003, 'Dr Test, épidémiologiste', 'expert', 'active', 'request', { expertise: 'épidémiologie' }),
  BADGE(2004, 'Association de test', 'organization', 'active', 'manual'),
  BADGE(2005, 'Personnalité de test', 'verified', 'active', 'wikidata'),
  BADGE(2006, 'Compte retiré', 'verified', 'revoked', 'manual', { ended_by: 'staff:7@intercom', end_reason: 'Impersonation confirmed (test)' }),
  BADGE(2007, 'Compte bloqué', null, 'blocked', 'manual', { ended_by: 'staff:7@intercom', end_reason: 'Abuse (test)' }),
];
const BHIST = (b) => [
  { id: 'h1', action: 'granted', actor: b.granted_by, source: b.source, reason: null, changes: null, created_at: iso(12) },
  ...(b.version > 1 ? [{ id: 'h2', action: 'updated', actor: 'staff:7@intercom', source: 'manual', reason: 'Category fixed (test)', changes: null, created_at: iso(18) }] : []),
];
const ORGKEYS = { b2002: [{ public_id: 'k1', label: 'Newsroom', created_at: iso(15), revoked_at: null }, { public_id: 'k2', label: 'Old key', created_at: iso(5), revoked_at: iso(9) }] };
const REQUESTS = [
  { public_id: 'r1', kind: 'badge', status: 'pending', account: { platform: 'x', external_id: '3001' }, category: 'media', org: null, title: 'Rédactrice en chef', justification: 'Test: I edit a regional daily paper and our account is not badged.\nSecond line.', contact: 'redaction@example.org', evidence_urls: ['https://example.org/equipe', 'https://example.org/presse.pdf'], created_at: iso(30, 8) },
  { public_id: 'r2', kind: 'affiliation', status: 'pending', account: { platform: 'x', external_id: '3002' }, org: { platform: 'x', external_id: '2002' }, category: null, title: 'Reporter', justification: null, contact: null, evidence_urls: [], created_at: iso(29, 14) },
  { public_id: 'r3', kind: 'badge', status: 'pending', account: { platform: 'bluesky', external_id: 'did:plc:abc' }, category: 'expert', org: null, title: null, justification: 'Test researcher.', contact: null, evidence_urls: ['https://example.org/labo'], created_at: iso(27, 10) },
];
const REPORTS = [
  { public_id: 'p1', status: 'open', account: { platform: 'x', external_id: '2002' }, reason: 'wrong_category', comment: 'Test: this is a blog, not a newspaper.', created_at: iso(30, 7) },
  { public_id: 'p2', status: 'open', account: { platform: 'x', external_id: '2005' }, reason: 'impersonation', comment: null, created_at: iso(28, 18) },
];
const AFFILS = [
  { public_id: 'a1', status: 'active', member: { platform: 'x', external_id: '3101' }, org: { platform: 'x', external_id: '2002' }, title: 'Reporter', is_primary: true, expires_at: '2027-09-01T00:00:00Z' },
  { public_id: 'a2', status: 'pending', member: { platform: 'x', external_id: '3102' }, org: { platform: 'x', external_id: '2001' }, title: null, is_primary: false, expires_at: null },
  { public_id: 'a3', status: 'expired', member: { platform: 'x', external_id: '3103' }, org: { platform: 'x', external_id: '2004' }, title: 'Volunteer', is_primary: false, expires_at: '2026-10-01T00:00:00Z' },
];
const IMPORTS = [
  { scope: 'Q142', status: 'done', started_at: iso(25, 3), finished_at: iso(25, 4), batches_done: 42, batches_total: 42 },
  { scope: 'intl', status: 'running', started_at: iso(30, 3), finished_at: null, batches_done: 5, batches_total: 12 },
];

const page = (list, url) => list.slice(Number(url.searchParams.get('offset') ?? 0), Number(url.searchParams.get('offset') ?? 0) + Number(url.searchParams.get('limit') ?? 100));
const find = (list, id) => list.find((x) => x.id === id || x.domain === id || x.public_id === id);

export default async function handle({ url, p, method, perms, send, error, body }) {
  /* ---------- registry ---------- */
  if (p === '/v1/registry' || p.startsWith('/v1/registry/') || p.startsWith('/v1/countries/')) {
    if (!need(perms, 'registry:read')) return error(403, 'TWR-AUTH-005'), true;
    const write = need(perms, 'registry:write');
    if (p === '/v1/registry' && method === 'GET') {
      const q = (url.searchParams.get('q') ?? '').toLowerCase(), c = url.searchParams.get('country'), t = url.searchParams.get('tier');
      const active = url.searchParams.get('active') !== 'false';
      return send(200, page(REGISTRY.filter((e) => e.active === active && (!c || e.country === c) && (!t || e.tier === t) && (!q || e.domain.includes(q) || e.publisher.toLowerCase().includes(q))), url)), true;
    }
    if (p === '/v1/registry' && method === 'POST') {
      if (!write) return error(403, 'TWR-AUTH-005'), true;
      const b = await body();
      if (!b.reason?.trim() || !b.domain || (b.statutory_independence && !b.independence_basis)) return error(422, 'TWR-ATL-013'), true;
      const e = ENTRY(REGISTRY.length + 1, b.domain, b.publisher, b.tier, b.kind, b.country ?? null, { ...b, reason: b.reason, origin: 'team', updated_by: 'staff:900@web', updated_at: new Date().toISOString() });
      REGISTRY.unshift(e); hist(e, 'created', b.reason);
      return send(201, e), true;
    }
    let m = p.match(/^\/v1\/registry\/([^/]+)(?:\/(history|deactivate|seed-control))?$/);
    if (m) {
      const e = find(REGISTRY, decodeURIComponent(m[1]));
      if (!e) return error(404, 'TWR-ATL-012'), true;
      if (m[2] === 'history') return send(200, HISTORY[e.id] ?? []), true;
      if (method === 'GET') return send(200, e), true;
      if (!write) return error(403, 'TWR-AUTH-005'), true;
      const b = await body();
      if (m[2] === 'seed-control') return send(202, { enqueued: true }), true;
      if (b.version !== e.version) return error(409, 'TWR-ATL-014'), true;
      if (!b.reason?.trim()) return error(422, 'TWR-ATL-013'), true;
      if (m[2] === 'deactivate') e.active = false; else { const { version, reason, ...fields } = b; Object.assign(e, fields, e.controlled_by && fields.controlled_by !== undefined ? { control_origin: 'team' } : {}); }
      e.version += 1; e.reason = b.reason; e.updated_at = new Date().toISOString(); e.updated_by = 'staff:900@web';
      hist(e, m[2] === 'deactivate' ? 'deactivated' : 'updated', b.reason);
      return send(200, e), true;
    }
    m = p.match(/^\/v1\/countries\/([A-Za-z]+)\/(sources|legal-portals|elections)$/);
    if (m) {
      const list = ((COUNTRY[m[1].toUpperCase()] ??= {})[m[2]] ??= []);
      if (method === 'GET') return send(200, list), true;
      if (!write) return error(403, 'TWR-AUTH-005'), true;
      const b = await body();
      const row = list.find((x) => KEYS[m[2]].every((k) => x[k] === b[k]));
      if (row && b.version != null && b.version !== row.version) return error(409, 'TWR-ATL-014'), true;
      const next = row ? Object.assign(row, b, { version: row.version + 1 }) : (list.push({ id: `n${list.length + 1}-${m[2]}`, country: m[1].toUpperCase(), version: 1, updated_by: 'staff:900@web', domain: b.url ? new URL(b.url).host : null, ...b }), list.at(-1));
      return send(200, next), true;
    }
  }

  /* ---------- watchlist ---------- */
  if (p.startsWith('/v1/watched-accounts')) {
    if (!need(perms, 'watchlist:read')) return error(403, 'TWR-AUTH-005'), true;
    if (method === 'GET') {
      const a = url.searchParams.get('active'), pl = url.searchParams.get('platform');
      return send(200, page(WATCHED.filter((w) => (a == null || w.active === (a === 'true')) && (!pl || w.platform === pl)), url)), true;
    }
    if (!need(perms, 'watchlist:write')) return error(403, 'TWR-AUTH-005'), true;
    const b = await body();
    if (method === 'POST') {
      if (WATCHED.some((w) => w.platform === b.platform && ((b.external_id && w.external_id === b.external_id) || (b.handle && w.handle === b.handle)))) return error(409, 'TWR-ING-009'), true;
      const w = { public_id: `00000000-0000-4000-8000-0000000001${WATCHED.length}`, platform: b.platform, external_id: b.external_id ?? null, handle: b.handle ?? null, category: b.category, priority: b.priority ?? 0, active: true, note: b.note ?? null, version: 1 };
      WATCHED.unshift(w);
      return send(201, w), true;
    }
    const w = WATCHED.find((x) => x.public_id === p.split('/').pop());
    if (!w) return error(404, 'TWR-ING-008'), true;
    if (b.version !== w.version) return error(409, 'TWR-GEN-004'), true;
    const { version, ...fields } = b; Object.assign(w, fields); w.version += 1;
    return send(200, w), true;
  }

  /* ---------- badges ---------- */
  if (p === '/v1/badges/categories') return send(200, CATEGORIES), true;
  if (p.startsWith('/v1/badges')) {
    if (!need(perms, 'badges:read')) return error(403, 'TWR-AUTH-005'), true;
    const manage = need(perms, 'badges:manage');
    const status = url.searchParams.get('status');
    if (p === '/v1/badges') {
      const c = url.searchParams.get('category'), s = url.searchParams.get('source');
      return send(200, page(BADGES.filter((b) => b.status === (status ?? 'active') && (!c || b.category === c) && (!s || b.source === s)), url)), true;
    }
    let m = p.match(/^\/v1\/badges\/accounts\/([^/]+)\/([^/]+)\/(badge|history|org-keys|revoke|block|unblock)$/);
    if (m) {
      const [, platform, id, what] = m;
      const b = BADGES.find((x) => x.account.platform === platform && x.account.external_id === decodeURIComponent(id));
      if (!b) return error(404, 'TWR-BDG-001'), true;
      if (what === 'badge') return send(200, b), true;
      if (what === 'history') return send(200, BHIST(b)), true;
      if (what === 'org-keys' && method === 'GET') return send(200, ORGKEYS[b.public_id] ?? []), true;
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const rb = await body();
      if (what === 'org-keys') { const k = { public_id: `k${Date.now()}`, label: rb.label ?? null, created_at: new Date().toISOString(), revoked_at: null }; (ORGKEYS[b.public_id] ??= []).unshift(k); return send(201, { ...k, token: 't12o_TEST_3f9a1c77b0d24e55a6c8e1d2f0b94a73' }), true; }
      if (what === 'revoke') Object.assign(b, { status: 'revoked', end_reason: rb.reason, ended_by: 'staff:900@web' });
      if (what === 'block') Object.assign(b, { status: 'blocked', end_reason: rb.reason, ended_by: 'staff:900@web' });
      if (what === 'unblock') b.status = 'revoked';
      b.version += 1;
      return send(200, b), true;
    }
    m = p.match(/^\/v1\/badges\/accounts\/([^/]+)\/([^/]+)$/);
    if (m && method === 'PUT') {
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const rb = await body(), id = decodeURIComponent(m[2]);
      let b = BADGES.find((x) => x.account.platform === m[1] && x.account.external_id === id);
      if (b?.status === 'blocked') return error(409, 'TWR-BDG-004'), true;
      if (b && rb.version != null && rb.version !== b.version) return error(409, 'TWR-BDG-005'), true;
      if (rb.expertise && rb.category !== 'expert') return error(422, 'TWR-BDG-027'), true;
      if (!b) { b = BADGE(id, null, rb.category, 'active', 'manual'); b.account = { platform: m[1], external_id: id }; BADGES.unshift(b); }
      const { version, ...f } = rb; Object.assign(b, f, { status: 'active', source: 'manual' }); b.version += 1;
      return send(200, b), true;
    }
    m = p.match(/^\/v1\/badges\/resolve\/x\/([^/]+)$/);
    if (m) {
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const h = decodeURIComponent(m[1]).toLowerCase();
      if (h === 'unknown') return error(404, 'TWR-BDG-025'), true;
      return send(200, { platform: 'x', external_id: '9988776655', handle: h, display_name: 'Compte de test', verified_type: 'business' }), true;
    }
    if (p === '/v1/badges/requests' && method === 'GET') { const k = url.searchParams.get('kind'); return send(200, page(REQUESTS.filter((r) => r.status === (status ?? 'pending') && (!k || r.kind === k)), url)), true; }
    m = p.match(/^\/v1\/badges\/requests\/([^/]+)(?:\/(approve|reject))?$/);
    if (m) {
      const r = REQUESTS.find((x) => x.public_id === m[1]);
      if (!r) return error(404, 'TWR-BDG-011'), true;
      if (!m[2]) return send(200, r), true;
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      if (r.status !== 'pending') return error(409, 'TWR-BDG-012'), true;
      const rb = await body();
      if (rb.expertise && rb.category !== 'expert') return error(422, 'TWR-BDG-027'), true;
      Object.assign(r, { status: m[2] === 'approve' ? 'approved' : 'rejected', decided_by: 'staff:900@web', decided_at: new Date().toISOString(), note: rb.note ?? null });
      return send(200, r), true;
    }
    if (p === '/v1/badges/reports' && method === 'GET') return send(200, page(REPORTS.filter((r) => r.status === (status ?? 'open')), url)), true;
    m = p.match(/^\/v1\/badges\/reports\/([^/]+)(?:\/(resolve))?$/);
    if (m) {
      const r = REPORTS.find((x) => x.public_id === m[1]);
      if (!r) return error(404, 'TWR-BDG-014'), true;
      if (!m[2]) return send(200, r), true;
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const rb = await body();
      Object.assign(r, { status: rb.status, note: rb.note ?? null, resolved_by: 'staff:900@web', resolved_at: new Date().toISOString() });
      return send(200, r), true;
    }
    if (p === '/v1/badges/affiliations' && method === 'GET') return send(200, page(AFFILS.filter((a) => !status || a.status === status), url)), true;
    if (p === '/v1/badges/affiliations' && method === 'POST') {
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const rb = await body();
      if (rb.member.external_id === rb.org.external_id) return error(422, 'TWR-BDG-020'), true;
      const a = { public_id: `a${AFFILS.length + 1}`, status: rb.validate_now === false ? 'pending' : 'active', member: rb.member, org: rb.org, title: rb.title ?? null, is_primary: false, expires_at: null };
      AFFILS.unshift(a);
      return send(201, a), true;
    }
    m = p.match(/^\/v1\/badges\/affiliations\/([^/]+)\/(validate|reconfirm|reject|revoke|primary)$/);
    if (m) {
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const a = AFFILS.find((x) => x.public_id === m[1]);
      if (!a) return error(404, 'TWR-BDG-007'), true;
      if (m[2] === 'validate') Object.assign(a, { status: 'active', expires_at: '2027-12-04T00:00:00Z' });
      if (m[2] === 'reject') a.status = 'rejected';
      if (m[2] === 'revoke') a.status = 'revoked';
      if (m[2] === 'primary') { AFFILS.forEach((x) => { x.is_primary = false; }); a.is_primary = true; }
      return send(200, a), true;
    }
    m = p.match(/^\/v1\/badges\/org-keys\/([^/]+)\/revoke$/);
    if (m) { for (const l of Object.values(ORGKEYS)) for (const k of l) if (k.public_id === m[1]) k.revoked_at = new Date().toISOString(); return send(204), true; }
    if (p === '/v1/badges/imports' && method === 'GET') return send(200, IMPORTS), true;
    if (p === '/v1/badges/imports/wikidata' && method === 'POST') {
      if (!manage) return error(403, 'TWR-AUTH-005'), true;
      const rb = await body();
      for (const s of rb.scopes ?? ['Q142']) IMPORTS.unshift({ scope: s, status: 'queued', started_at: new Date().toISOString(), finished_at: null });
      return send(202, { enqueued: true }), true;
    }
  }
  return false;
}
