/*
 * Mock routes of the fact-check workspace for the TEAM (a session with cases:read, i.e. MOCK_PERMS=all / STAFF=1):
 * the list with every status (published and not), the details of unpublished cases, "me too". Test data only.
 */
const at = (d, h = 9) => `2026-11-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`;
const EXTRA = [
  ['Le prix du carburant a baissé de 20 % en deux semaines', 'requested', 26, 'statistic'],
  ['Cette vidéo montre une manifestation à Lyon en novembre', 'investigating', 25, 'historical_fact'],
  ['Un ministre a affirmé que les écoles fermeront le lundi', 'reviewing', 25, 'quote'],
  ['Le vaccin contiendrait des puces électroniques', 'closed', 24, 'causal'],
].map(([title, status, d, claim_type], i) => {
  const post = String(1850000000000000500n + BigInt(i));
  return {
    short_id: `a1b2c3${String(10 + i)}`, public_id: `a1b2c3${String(10 + i)}-0000-4000-8000-00000000000${i}`, kind: 'fact_check', title,
    platform: 'x', x_post_id: post, external_id: post, url: `https://x.com/i/status/${post}`, published_url: null, published_at: null,
    created_at: at(d, 8), updated_at: at(d, 15), claim_type, claim_lang: 'fr', jurisdictions: ['FR'], veracity: null, context_need: null,
    verdict_state: status === 'reviewing' ? 'draft' : null, status, priority: i * 10, assigned_to: status === 'requested' ? null : 'Équipe de test',
  };
});

/* statuses of 8629aa50..57 as tools/mock/staff.js (the instruction circuit) has them */
const STATUS = ['investigating', 'reviewing', 'published', 'requested', 'closed', 'requested', 'investigating', 'published'];

export default async function handle({ url, p, method, perms, send, error }) {
  if (!perms.includes('cases:read')) return false;
  const { MOCK_CASE_ROWS, mockDetails, mockPublicFields } = await import('../tower-mock.js');
  const published = MOCK_CASE_ROWS.map((c, i) => ({ ...mockPublicFields(c), status: STATUS[i] ?? 'published' }));
  if (p === '/v1/cases/search') {
    const qs = url.searchParams, q = (qs.get('q') ?? '').toLowerCase(), ver = qs.getAll('veracity'), type = qs.getAll('claim_type');
    let items = [...published, ...EXTRA].filter((c) => (!qs.get('status') || c.status === qs.get('status')) && (!q || c.title.toLowerCase().includes(q))
      && (!ver.length || ver.includes(c.veracity)) && (!type.length || type.includes(c.claim_type)) && (!qs.get('context_need') || c.context_need === qs.get('context_need')));
    if (qs.get('sort') === 'oldest') items = [...items].reverse();
    const per = Number(qs.get('per_page') ?? 20), page = Number(qs.get('page') ?? 1);
    return send(200, { items: items.slice((page - 1) * per, page * per), page, per_page: per, total: items.length, pages: Math.ceil(items.length / per) }), true;
  }
  let m = p.match(/^\/v1\/cases\/([^/]+)\/(details|discussion|verdict)$/);
  if (m) {
    const extra = EXTRA.find((c) => c.short_id === m[1]);
    const base = MOCK_CASE_ROWS.find((c) => c.short_id === m[1]);
    if (m[2] === 'details' && extra) {
      return send(200, { ...extra, under_investigation: true, content: { platform: 'x', external_id: extra.external_id, url: extra.url, lang: 'fr' }, claim: null, verdict: null, note: null,
        posts_count: 1, timeline: [{ status: 'requested', at: extra.created_at, from_status: null, actor: 'Camille D.', reason: null }, ...(extra.status !== 'requested' ? [{ status: extra.status, at: extra.updated_at, from_status: 'requested', actor: 'Équipe de test', reason: 'Pris en charge' }] : [])],
        internal: { discord_thread_id: '1100000000000000001', draft_id: null, verdict_status: null, confidence: null, level: 'N2', version: 3, opened_by: 'Camille D.' } }), true;
    }
    if (m[2] === 'details' && base) {
      return send(200, { ...mockDetails(base), status: STATUS[MOCK_CASE_ROWS.indexOf(base)] ?? 'published', priority: 0, assigned_to: 'Équipe de test',
        timeline: mockDetails(base).timeline.map((t) => ({ ...t, actor: 'Équipe de test' })),
        internal: { discord_thread_id: '1100000000000000002', draft_id: null, verdict_status: 'published', confidence: 0.87, level: 'N3', version: 4, opened_by: 'Radar' } }), true;
    }
    if (extra && m[2] === 'discussion') return send(200, { case: extra.short_id, closed: false, closed_until: null, reason: null, messages: [] }), true;
    if (extra && m[2] === 'verdict') return send(200, { case: extra.short_id, open: null, reviews: [], premortem_suggested: false, under_investigation: true, published: null }), true;
  }
  m = p.match(/^\/v1\/cases\/([^/]+)\/requests$/);
  if (m && method === 'POST') {
    const c = EXTRA.find((x) => x.short_id === m[1]);
    return c ? (send(200, { ...c, request_count: 2, version: 3 }), true) : (error(404, 'TWR-DOS-001'), true);
  }
  return false;
}
