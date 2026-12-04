/*
 * Mock routes for the account screens (settings dialog, /connexion, /demander): sign-in methods, second factors,
 * secure session, recovery codes, sessions, own audit log. In memory, TEST DATA ONLY. Override the shared mock for
 * the routes below (this module runs first).
 *
 * Secure session: the TOTP code 123456 or any recovery code opens it. MOCK_NEED_RECENT=1 makes removing a method answer
 * TWR-AUTH-015 once (a sign-in that is not recent enough).
 */
const at = (d, h = 10) => `2026-11-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`;

const state = {
  methods: [
    { kind: 'email', id: '1', label: 'camille@example.org', created_at: at(2) },
    { kind: 'passkey', id: '2', label: null, created_at: at(3, 18) },
    { kind: 'discord', id: '3', label: null, created_at: at(5, 9) },
  ],
  credentials: [{ id: '7', name: 'Clé du bureau', passkey: false, ops_trusted: false, created_at: at(10), last_used_at: '2026-12-01T08:00:00Z' }],
  totp: false, codesLeft: 0, pendingTotp: false, secure: false, recentRefused: false,
  sessions: [
    { id: '41', kind: 'web', method: 'passkey', factor: null, client_id: null, user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', created_at: at(30, 9), last_seen_at: '2026-12-04T09:30:00Z', expires_at: '2026-12-30T09:00:00Z', current: true },
    { id: '38', kind: 'web', method: 'email', factor: null, client_id: null, user_agent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', created_at: at(20, 9), last_seen_at: '2026-11-28T21:00:00Z', expires_at: '2026-12-20T09:00:00Z', current: false },
    { id: '35', kind: 'web', method: 'discord', factor: null, client_id: null, user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0', created_at: at(12, 9), last_seen_at: '2026-11-20T18:00:00Z', expires_at: '2026-12-12T09:00:00Z', current: false },
  ],
};
const codes = () => Array.from({ length: 10 }, (_, i) => `${(0x4a2f1 + i * 7919).toString(36).padStart(5, '0')}-${(0x91c3b + i * 104729).toString(36).padStart(5, '0')}`);
const AUDIT = ['auth.signed_in', 'case.requested', 'discussion.message_posted', 'auth.identity_linked', 'discussion.reaction_added', 'auth.session_revoked', 'case.requested']
  .flatMap((action, i) => Array.from({ length: 4 }, (_, j) => ({
    id: String(1000 - i * 4 - j), created_at: `2026-12-0${Math.min(4, 1 + Math.floor((i * 4 + j) / 8))}T${String(20 - ((i * 4 + j) % 8) * 2).padStart(2, '0')}:10:00Z`,
    actor: 'account:900@web', account_id: '900', channel: 'web', action: j === 3 && i === 1 ? 'case.requested' : action, outcome: i === 3 && j === 1 ? 'denied' : 'done',
    target_type: null, target_id: null, data: {}, reason: i === 3 && j === 1 ? 'TWR-AUTH-005' : null, request_id: null, critical: false,
  })));

export default async function handle({ p, url, method, me, send, error, body }) {
  if (!p.startsWith('/v1/auth/') && p !== '/v1/audit') return false;
  if (p === '/v1/auth/providers') return send(200, { methods: ['passkey', 'email', 'x', 'discord', 'google', 'github'] }), true;
  if (!me) return false;
  const post = method === 'POST';
  if (p === '/v1/auth/session') return send(200, { account_id: '900', session_id: '41', channel: 'web', secure: state.secure, secure_factor: state.secure ? 'totp' : null, critical_dormant: state.secure ? [] : ['audit:read'] }), true;
  if (p === '/v1/auth/methods' && method === 'GET') return send(200, state.methods), true;
  let m = p.match(/^\/v1\/auth\/methods\/([^/]+)\/([^/]+)$/);
  if (m && method === 'DELETE') {
    if (state.methods.length <= 1) return error(409, 'TWR-AUTH-014'), true;
    if (process.env.MOCK_NEED_RECENT === '1' && !state.recentRefused) { state.recentRefused = true; return error(401, 'TWR-AUTH-015'), true; }
    state.methods = state.methods.filter((x) => !(x.kind === m[1] && x.id === m[2]));
    return send(204), true;
  }
  if (p === '/v1/auth/sessions' && method === 'GET') return send(200, state.sessions), true;
  m = p.match(/^\/v1\/auth\/sessions\/([^/]+)$/);
  if (m && method === 'DELETE') { state.sessions = state.sessions.filter((s) => s.id !== m[1]); return send(204), true; }
  if (p === '/v1/auth/factors') return send(200, { credentials: state.credentials, totp: state.totp, recovery_codes_left: state.codesLeft }), true;
  if (p === '/v1/auth/totp' && post) { state.pendingTotp = true; return send(200, { secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', otpauth_uri: 'otpauth://totp/Seat%2012A:camille?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Seat%2012A' }), true; }
  if (p === '/v1/auth/totp/confirm' && post) {
    const b = await body();
    if (!state.pendingTotp || b.code !== '123456') return error(401, 'TWR-AUTH-011'), true;
    state.totp = true; state.codesLeft = 10; state.pendingTotp = false;
    return send(200, { recovery_codes: codes() }), true;
  }
  if (p === '/v1/auth/totp' && method === 'DELETE') { if (!state.secure) return error(403, 'TWR-AUTH-006'), true; state.totp = false; state.codesLeft = 0; return send(204), true; }
  if (p === '/v1/auth/recovery-codes' && post) { if (!state.secure) return error(403, 'TWR-AUTH-006'), true; state.codesLeft = 10; return send(200, { recovery_codes: codes() }), true; }
  m = p.match(/^\/v1\/auth\/webauthn\/([^/]+)$/);
  if (m && method === 'DELETE') { if (!state.secure) return error(403, 'TWR-AUTH-006'), true; state.credentials = state.credentials.filter((c) => c.id !== m[1]); return send(204), true; }
  if (p === '/v1/auth/secure/options' && post) return send(200, { handle: 'h', webauthn: null, totp: state.totp }), true;
  if (p === '/v1/auth/secure' && post) {
    const b = await body();
    if (b.totp_code === '123456' || b.recovery_code) { state.secure = true; return send(200, { session_id: '42', factor: b.totp_code ? 'totp' : 'recovery_code', expires_at: '2026-12-04T11:00:00Z', presence_seconds: 120, idle_seconds: 900 }), true; }
    return error(401, 'TWR-AUTH-011'), true;
  }
  if (p === '/v1/auth/secure' && method === 'DELETE') { state.secure = false; return send(204), true; }
  if (p === '/v1/auth/secure/presence' && post) return send(200, { ok: true }), true;
  if (p === '/v1/audit') {
    const before = Number(url.searchParams.get('before') ?? 0), limit = Number(url.searchParams.get('limit') ?? 50);
    const rows = AUDIT.filter((e) => !before || Number(e.id) < before);
    const items = rows.slice(0, limit);
    return send(200, { items, next_before: rows.length > limit ? items[items.length - 1].id : null }), true;
  }
  return false;
}
