/*
 * Mock routes for the staff screens: accounts, roles, quotas, audit log, LLM usage, stored errors. In memory,
 * TEST DATA ONLY (made-up people and events, never shown to visitors).
 *
 * - Critical routes answer TWR-AUTH-006 when a secure session is required and not open. "Secure" means, tolerantly:
 *   MOCK_SECURE=1, a `t12a_secure` cookie, or `globalThis.__mockSecure()` (tools/mock/account.js may expose it).
 *   Without any of these being known the mock does not enforce (MOCK_STRICT=1 enforces unless one of them says secure).
 * - MOCK_RANK=<n> turns the signed-in person into a non-owner whose highest role has position n (to see the
 *   hierarchy locks); without hierarchy:bypass.
 * - The audit log is served by tools/mock/0-admin-audit.js (it must run before account.js, which answers /v1/audit
 *   for the person's own log): it only takes over when the request is not for account 900 alone.
 */
const ALL = ['cases:read_public','cases:read','cases:create','cases:contribute','cases:review','cases:respond','cases:decide','cases:publish','queue:manage','factcheck:ai_request','claim_groups:manage','reference_facts:write','reference_facts:validate','discussions:read','discussions:post','discussions:moderate','users:read','users:restrict','users:manage','users:ban','roles:manage','permissions:manage_others','permissions:manage_self','hierarchy:bypass','registry:read','registry:write','watchlist:read','watchlist:write','badges:read_public','badges:submit','badges:read','badges:manage','usage:read','quotas:manage','errors:read','errors:manage','audit:read','ops:execute'];
const CRITICAL = ['users:manage', 'users:ban', 'roles:manage', 'permissions:manage_others', 'permissions:manage_self', 'hierarchy:bypass', 'quotas:manage', 'audit:read', 'ops:execute'];
const RESTRICTED = ['discussions:post', 'cases:contribute', 'cases:create'];
const iso = (d, h = 10, m = 0) => `2026-${d > 30 ? '12' : '11'}-${String(d > 30 ? d - 30 : d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`;
const RANK = process.env.MOCK_RANK != null ? Number(process.env.MOCK_RANK) : null;
const ME_ID = '900';

const BASE = ['cases:read_public', 'cases:create', 'cases:contribute', 'discussions:read', 'discussions:post', 'registry:read', 'badges:read_public', 'badges:submit'];
const REVIEWERS = ['cases:read', 'cases:review', 'cases:respond', 'reference_facts:write', 'watchlist:read', 'badges:read'];
const EDITORS = [...REVIEWERS, 'cases:decide', 'cases:publish', 'queue:manage', 'factcheck:ai_request', 'claim_groups:manage', 'reference_facts:validate', 'discussions:moderate', 'users:read', 'users:restrict', 'registry:write', 'watchlist:write', 'badges:manage', 'usage:read'];
let ROLES = [
  { id: '1', name: 'Contributors', kind: 'base', position: 0, public: false, permissions: BASE },
  { id: '2', name: 'Visitors', kind: 'visitors', position: 0, public: false, permissions: ['cases:read_public', 'discussions:read', 'registry:read', 'badges:read_public', 'badges:submit'] },
  { id: '3', name: 'Reviewers', kind: 'custom', position: 1, public: true, permissions: REVIEWERS },
  { id: '4', name: 'Editors', kind: 'custom', position: 2, public: true, permissions: EDITORS },
  { id: '5', name: 'Modération', kind: 'custom', position: 3, public: false, permissions: ['discussions:moderate', 'users:read', 'users:restrict', 'cases:read'] },
  { id: '6', name: 'Équipe technique', kind: 'custom', position: 4, public: false, permissions: ['errors:read', 'errors:manage', 'usage:read', 'users:read', 'cases:read'] },
];
const ROLE_QUOTAS = {};
let ACCOUNTS = [
  ['900', 'Camille D.', 'active', '281400000000000001', true, [], [], [], '2026-11-02T10:00:00Z'],
  ['101', 'Inès Marchand', 'active', '281400000000000102', false, ['4', '5'], [], [], iso(3, 9)],
  ['102', 'Mathieu Roussel', 'active', '281400000000000103', false, ['3'], ['cases:decide'], [], iso(4, 14)],
  ['103', 'Sofia Benali', 'active', '281400000000000104', false, ['5'], [], [], iso(6, 11)],
  ['104', 'Hugo Lambert', 'active', null, false, ['6'], [], ['usage:read'], iso(8, 16)],
  ['105', 'Léo P.', 'restricted', null, false, [], [], [], iso(9, 8)],
  ['106', 'Nadia Chevalier', 'active', '281400000000000107', false, ['3'], [], [], iso(10, 19)],
  ['107', 'Paul Garnier', 'banned', null, false, [], [], [], iso(11, 12)],
  ['108', 'Élise Fontaine', 'active', null, false, [], ['discussions:moderate'], [], iso(12, 7)],
  ['109', 'Karim Haddad', 'active', '281400000000000110', false, ['3', '5'], [], [], iso(13, 10)],
  ['110', 'Alice Perrin', 'active', null, false, [], [], [], iso(14, 15)],
  ['111', 'Thomas Girard', 'active', null, false, [], [], ['discussions:post'], iso(15, 9)],
  ['112', 'Yasmine Aubert', 'active', '281400000000000113', false, [], [], [], iso(16, 21)],
  ['113', 'Romain Lefèvre', 'active', null, false, ['3'], [], [], iso(17, 13)],
].map(([id, display_name, status, discord_id, is_owner, role_ids, allowed, denied, created_at]) => ({ id, display_name, status, discord_id, is_owner, role_ids, allowed, denied, created_at, restricted_until: status === 'restricted' ? '2026-12-20T23:59:59Z' : null }));

const roleOut = (r) => ({ ...r, members: r.kind === 'custom' ? ACCOUNTS.filter((a) => a.role_ids.includes(r.id)).length : 0 });
const rankOf = (a) => (a.is_owner ? 99 : Math.max(0, ...a.role_ids.map((i) => ROLES.find((r) => r.id === i)?.position ?? 0)));
function accountOut(a) {
  const roles = a.role_ids.map((i) => ROLES.find((r) => r.id === i)).filter(Boolean).sort((x, y) => y.position - x.position).map(roleOut);
  let eff = a.is_owner ? ALL.filter((p) => !['content:ingest'].includes(p)) : [...new Set([...ROLES[0].permissions, ...roles.flatMap((r) => r.permissions), ...a.allowed])].filter((p) => !a.denied.includes(p));
  if (a.status === 'restricted') eff = eff.filter((p) => !RESTRICTED.includes(p));
  return { id: a.id, display_name: a.display_name, status: a.status, discord_id: a.discord_id, is_owner: a.is_owner, rank: rankOf(a), roles, allowed: a.allowed, denied: a.denied, effective_permissions: eff, restricted_until: a.restricted_until, created_at: a.created_at };
}

/* ---------- audit log ---------- */
const KINDS = [
  ['role.created', 'role', '6', true], ['role.updated', 'role', '5', true], ['role.quotas_updated', 'role', '4', true], ['account.permissions_changed', 'account', '102', true],
  ['account.roles_changed', 'account', '101', true], ['account.status_changed', 'account', '107', true], ['auth.secure_opened', 'session', '42', true], ['secure.read', 'path', '/v1/audit', false],
  ['case.published', 'case', '8629aa50', false], ['discussion.message_hidden', 'message', '5', false], ['POST /v1/roles', 'path', '/v1/roles', false], ['case.decided', 'case', '8629aa52', false],
  ['badge.granted', 'badge', 'x:1234', false], ['error.resolved', 'error', 'fp-3', false],
];
const WHO = ['900', '101', '102', '103', '104'];
const AUDIT = Array.from({ length: 140 }, (_, i) => {
  const [action, target_type, target_id, critical] = KINDS[(i * 7 + 3) % KINDS.length];
  const denied = i % 11 === 4;
  const account_id = WHO[(i * 3) % WHO.length];
  const n = 139 - i;
  return {
    id: String(2000 - i), created_at: new Date(Date.parse('2026-12-04T09:30:00Z') - i * 3_300_000).toISOString(),
    actor: `account:${account_id}@${i % 5 === 0 ? 'intercom' : 'web'}`, account_id, channel: i % 5 === 0 ? 'intercom' : 'web',
    action: denied ? `POST /v1/${target_type === 'role' ? 'roles' : 'accounts'}` : action, outcome: denied ? 'denied' : 'done',
    target_type, target_id: n % 3 ? target_id : String(100 + (n % 14)),
    data: denied ? { code: 'TWR-AUTH-005', permission: critical ? 'roles:manage' : 'cases:decide' } : action.startsWith('role.') ? { name: 'Modération', permissions_added: ['users:restrict'], position: 3 } : action.startsWith('account.') ? { changes: { 'discussions:moderate': 'allow' }, before: null } : { note: 'Données de test' },
    reason: denied ? 'TWR-AUTH-005' : (i % 7 === 0 ? 'Message hors sujet répété' : null), request_id: `req-${(0xa1b2c3 + i * 97).toString(16)}`, critical: critical && !denied,
  };
});
export function audit({ url, p, method, send, error }) {
  if (p !== '/v1/audit' || method !== 'GET') return false;
  const q = url.searchParams;
  const acc = q.get('account_id');
  if (acc === ME_ID && ![...q.keys()].some((k) => ['action', 'target_type', 'target_id', 'outcome'].includes(k))) return false;   // account.js
  if (!['account_id', 'action', 'target_type', 'target_id', 'outcome', 'before', 'limit'].every(() => true)) return false;
  const before = Number(q.get('before') ?? 0), limit = Math.min(200, Number(q.get('limit') ?? 50));
  const rows = AUDIT.filter((e) => (!acc || e.account_id === acc) && (!q.get('action') || e.action.toLowerCase().includes(q.get('action').toLowerCase())) && (!q.get('target_type') || e.target_type === q.get('target_type'))
    && (!q.get('target_id') || e.target_id === q.get('target_id')) && (!q.get('outcome') || e.outcome === q.get('outcome')) && (!before || Number(e.id) < before));
  const items = rows.slice(0, limit);
  return send(200, { items, next_before: rows.length > limit ? items[items.length - 1].id : null }), true;
}

/* ---------- LLM usage, errors ---------- */
const USAGE = {
  day: '2026-12-04', usage_tier: 2, period_start: '2026-12-01', period_end: '2026-12-31',
  free: [
    { provider: 'google', free_group: 'gemini-flash', used_tokens: 842_000, allowance_tokens: 1_000_000 },
    { provider: 'mistral', free_group: 'experiment', used_tokens: 120_500, allowance_tokens: 500_000 },
    { provider: 'groq', free_group: 'llama-70b', used_tokens: 12_400, allowance_tokens: 1_000_000 },
  ],
  scopes: [
    { scope: 'global', spent_usd_micros: 18_452_300, reserved_usd_micros: 1_200_000, cap_usd_micros: 50_000_000 },
    { scope: 'provider:anthropic', spent_usd_micros: 14_100_000, reserved_usd_micros: 900_000, cap_usd_micros: 30_000_000 },
    { scope: 'provider:google', spent_usd_micros: 4_352_300, reserved_usd_micros: 300_000, cap_usd_micros: 10_000_000 },
    { scope: 'provider:x', spent_usd_micros: 0, reserved_usd_micros: 0, cap_usd_micros: 0 },
  ],
};
const CATALOG = [
  ['TWR-LLM-002', 'LLM provider unavailable', 502, 'error', true, true, 'The provider answered with a 5xx; retried automatically with backoff.'],
  ['TWR-ING-004', 'Post could not be fetched', 502, 'warning', true, true, 'The X API refused or timed out; check the rate limit window.'],
  ['TWR-ACC-009', 'Audit log partition maintenance failed', 500, 'error', true, true, 'Monthly partitions are created ahead by the hangar maintenance loop; rows land in audit_log_default meanwhile.'],
  ['TWR-DB-001', 'Database unavailable', 503, 'critical', true, true, 'Check the Railway Postgres service and the connection pool.'],
  ['TWR-AUTH-009', 'Sign-in with the external provider failed', 400, 'warning', true, false, 'Code exchange or profile read refused by the provider; check the client credentials and the redirect URL registered at the provider.'],
  ['TWR-AUTH-005', 'Missing permission', 403, 'info', false, false, ''],
].map(([code, title, http_status, severity, store, retryable, hint]) => ({ code, title, http_status, severity, store, retryable, hint }));
const ERRORS = [
  ['a1f3c9d2', 'TWR-LLM-002', 'error', 'hangar', 'tower/core/llm/client.py:212', 'ProviderUnavailable', 'Upstream returned 503 after 3 attempts', 41, 2, 4, null],
  ['b72e08aa', 'TWR-ING-004', 'warning', 'gate', 'tower/core/ingest/x.py:88', 'TimeoutError', 'Timed out fetching post 18500000000000000XX', 17, 1, 4, null],
  ['c0d4e5f6', 'TWR-ACC-009', 'error', 'hangar', 'tower/hangar/maintenance.py:54', 'PostgresError', 'permission denied to create partition audit_log_y2027m01', 3, 3, 3, null],
  ['d9a8b7c6', 'TWR-AUTH-009', 'warning', 'gate', 'tower/core/auth/oauth.py:140', 'OAuthError', 'invalid_grant: code expired', 9, 20, 28, 'resolved'],
  ['e5f4a3b2', 'TWR-DB-001', 'critical', 'gate', 'tower/core/db.py:31', 'OperationalError', 'connection pool exhausted', 1, 12, 12, 'resolved'],
].map(([fingerprint, code, severity, process, location, exception_type, last_message, occurrences, f, l, res]) => {
  const c = CATALOG.find((x) => x.code === code);
  return { fingerprint, code, severity, title: c.title, process, location, exception_type, last_message, last_context: { request_id: `req-${fingerprint}`, attempt: 3, path: '/v1/factcheck/requests' }, occurrences,
    first_seen: iso(f, 8, 12), last_seen: iso(l, 9 + (occurrences % 8), 40), resolved_at: res ? iso(l + 1, 10) : null, resolved_by: res ? '101' : null, resolution_note: res ? 'Cause externe, rétabli par le fournisseur.' : null,
    last_traceback: `Traceback (most recent call last):\n  File "${location.split(':')[0]}", line ${location.split(':')[1]}, in call\n    return await self._send(request, timeout=settings.llm_timeout)\n  File "tower/core/llm/transport.py", line 77, in _send\n    raise ${exception_type}("${last_message}")\n${exception_type}: ${last_message}`,
    hint: c.hint, retryable: c.retryable };
});
const errorList = ({ last_traceback, hint, retryable, ...e }) => e;

/* ---------- routes ---------- */
const needsSecure = () => !(process.env.MOCK_SECURE === '1' || globalThis.__mockSecure?.() === true) && (process.env.MOCK_STRICT === '1' || typeof globalThis.__mockSecure === 'function');
const hasCookie = (req) => /(?:^|;\s*)t12a_secure=/.test(req.headers.cookie ?? '');

export default async function handle(ctx) {
  const { req, url, p, method, me, send, error, body } = ctx;
  const mine = ['/v1/accounts', '/v1/roles', '/v1/quotas', '/v1/llm/usage', '/v1/errors'];
  if (!mine.some((x) => p === x || p.startsWith(`${x}/`))) {
    if (p === '/v1/me' && RANK != null && me) return send(200, { ...accountOut(ACCOUNTS[0]), is_owner: false, rank: RANK, roles: [], effective_permissions: ALL.filter((x) => x !== 'hierarchy:bypass'), actor_permissions: ALL.filter((x) => x !== 'hierarchy:bypass'), allowed: [], denied: [], restricted_until: null }), true;
    return false;
  }
  if (p === '/v1/errors/catalog') return send(200, CATALOG), true;
  if (!me) return error(403, 'TWR-AUTH-005'), true;
  const critical = () => { if (needsSecure() && !hasCookie(req)) { error(403, 'TWR-AUTH-006'); return true; } return false; };

  if (p === '/v1/llm/usage') return send(200, USAGE), true;
  if (p === '/v1/quotas') return send(200, { items: [['cases.create', 10], ['factcheck.ai_request', 3], ['discussions.post', 50], ['contributions.submit', 20], ['mcp.calls', 500], ['citations.check', 100]].map(([quota, default_limit]) => ({ quota, default_limit })) }), true;

  if (p === '/v1/errors' && method === 'GET') {
    const code = url.searchParams.get('code'), all = url.searchParams.get('include_resolved') === 'true';
    return send(200, ERRORS.filter((e) => (all || !e.resolved_at) && (!code || e.code === code)).sort((a, b) => b.last_seen.localeCompare(a.last_seen)).map(errorList)), true;
  }
  let m = p.match(/^\/v1\/errors\/([^/]+)(\/resolve)?$/);
  if (m) {
    const e = ERRORS.find((x) => x.fingerprint === m[1]);
    if (!e) return error(404, 'TWR-GEN-404'), true;
    if (m[2] && method === 'POST') { const b = await body(); Object.assign(e, { resolved_at: '2026-12-04T09:45:00Z', resolved_by: ME_ID, resolution_note: b.note ?? null }); return send(200, errorList(e)), true; }
    return send(200, e), true;
  }

  if (p === '/v1/accounts' && method === 'GET') {
    const q = url.searchParams, after = Number(q.get('after') ?? 0), limit = Number(q.get('limit') ?? 100), role = q.get('role_id');
    const rows = ACCOUNTS.filter((a) => Number(a.id) > after && (!role || a.role_ids.includes(role))).sort((a, b) => Number(a.id) - Number(b.id));
    return send(200, { items: rows.slice(0, limit).map(accountOut) }), true;
  }
  m = p.match(/^\/v1\/accounts\/(\d+)(?:\/(roles|permissions|status))?$/);
  if (m) {
    const a = ACCOUNTS.find((x) => x.id === m[1]);
    if (!a) return error(404, 'TWR-ACC-001'), true;
    if (!m[2] && method === 'GET') return send(200, accountOut(a)), true;
    if (a.is_owner) return error(403, 'TWR-ACC-002'), true;
    const b = await body();
    if (m[2] === 'roles') {
      if (critical()) return true;
      a.role_ids = [...new Set([...a.role_ids.filter((i) => !(b.remove ?? []).includes(i)), ...(b.add ?? [])])];
      return send(200, accountOut(a)), true;
    }
    if (m[2] === 'permissions') {
      if (critical()) return true;
      for (const [perm, st] of Object.entries(b.changes ?? {})) {
        if (!ALL.includes(perm)) return error(422, 'TWR-STF-007'), true;
        a.allowed = a.allowed.filter((x) => x !== perm); a.denied = a.denied.filter((x) => x !== perm);
        if (st === 'allow') a.allowed.push(perm); if (st === 'deny') a.denied.push(perm);
      }
      return send(200, accountOut(a)), true;
    }
    if (m[2] === 'status') {
      if (a.id === ME_ID) return error(403, 'TWR-ACC-003'), true;
      if ((b.status === 'banned' || a.status === 'banned') && critical()) return true;
      if (b.status === 'banned' && !b.confirmation) return error(403, 'TWR-AUTH-021'), true;
      a.status = b.status; a.restricted_until = b.status === 'restricted' ? b.until ?? null : null;
      return send(200, accountOut(a)), true;
    }
  }

  if (p === '/v1/roles' && method === 'GET') return send(200, { items: [...ROLES].sort((a, b) => b.position - a.position || (a.kind === 'base' ? -1 : 1)).map(roleOut) }), true;
  if (p === '/v1/roles' && method === 'POST') {
    if (critical()) return true;
    const b = await body();
    if (ROLES.some((r) => r.name.toLowerCase() === String(b.name).toLowerCase())) return error(409, 'TWR-ACC-005'), true;
    ROLES.forEach((r) => { if (r.kind === 'custom') r.position += 0; });
    const role = { id: String(Math.max(...ROLES.map((r) => Number(r.id))) + 1), name: b.name, kind: 'custom', position: b.position ?? 1, public: !!b.public, permissions: b.permissions ?? [] };
    if (role.position <= 1) { ROLES.filter((r) => r.kind === 'custom').forEach((r) => { r.position += 1; }); role.position = 1; }
    ROLES.push(role);
    return send(201, roleOut(role)), true;
  }
  m = p.match(/^\/v1\/roles\/(\d+)(?:\/(quotas))?$/);
  if (m) {
    const r = ROLES.find((x) => x.id === m[1]);
    if (!r) return error(404, 'TWR-ACC-004'), true;
    if (critical()) return true;
    if (m[2] === 'quotas' && method === 'PUT') {
      const b = await body();
      if (Object.values(b.limits ?? {}).some((v) => !Number.isInteger(v) || v < 0 || v > 1_000_000)) return error(422, 'TWR-QTA-002'), true;
      ROLE_QUOTAS[r.id] = b.limits ?? {};
      return send(200, { role_id: r.id, limits: ROLE_QUOTAS[r.id] }), true;
    }
    if (method === 'DELETE') {
      if (r.kind !== 'custom') return error(409, 'TWR-ACC-006'), true;
      ROLES = ROLES.filter((x) => x !== r); ACCOUNTS.forEach((a) => { a.role_ids = a.role_ids.filter((i) => i !== r.id); });
      return send(204), true;
    }
    if (method === 'PATCH') {
      const b = await body();
      if (r.kind !== 'custom' && (b.position != null || b.name != null || b.public != null)) return error(409, 'TWR-ACC-006'), true;
      if (b.name && ROLES.some((x) => x !== r && x.name.toLowerCase() === b.name.toLowerCase())) return error(409, 'TWR-ACC-005'), true;
      if (b.position != null && b.position !== r.position) {
        const from = r.position, to = b.position;
        ROLES.filter((x) => x.kind === 'custom' && x !== r).forEach((x) => {
          if (to > from && x.position > from && x.position <= to) x.position -= 1;
          if (to < from && x.position >= to && x.position < from) x.position += 1;
        });
        r.position = to;
      }
      if (b.name) r.name = b.name; if (b.public != null) r.public = b.public; if (b.permissions) r.permissions = b.permissions;
      return send(200, roleOut(r)), true;
    }
  }
  return false;
}
