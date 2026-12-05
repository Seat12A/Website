/*
 * Mock routes for the team tools: instruction circuit of a fact-check (framing, evidence, notes, verdict draft, reviews,
 * validation, transitions, queue, history, corrections, ai-request), the queue, in-progress work, drafts and reference
 * facts. In memory, TEST DATA ONLY (made up for the layout). Gated by ctx.perms like Tower (401 without session, 403
 * without the permission). Overrides the shared mock for GET /v1/cases/{id} and GET /v1/cases/{id}/verdict of the cases
 * below (short ids 8629aa50 to 8629aa57), and answers /v1/cases/queue, /v1/drafts, /v1/reference-facts.
 *
 * Cases: 50 investigating (you are the investigator), 51 reviewing (written by someone else), 52 published,
 * 53 requested, 54 closed, 55 requested, 56 investigating (someone else), 57 published.
 * The session is account "900" (Camille D.).
 */
const ME = '900', ME_NAME = 'Camille D.';
const at = (d, h = 10) => `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`;
const now = () => new Date().toISOString();

const SPEC = [
  ['Le chômage a doublé en un an', 'investigating', ME, 3, 'none'],
  ['Le président a déclaré la guerre au café', 'reviewing', '7', 5, 'none'],
  ['Cette photo de manifestation a été prise hier à Paris', 'published', '7', 2, 'none'],
  ['Les prix de l’électricité ont augmenté de 10 % au 1er août', 'requested', null, 9, 'none'],
  ['La loi interdit désormais de filmer la police', 'closed', null, 1, 'none'],
  ['Ce vaccin provoque des maladies graves chez les enfants', 'requested', null, 14, 'health'],
  ['La ville a fermé toutes ses piscines cet été', 'investigating', '7', 2, 'none'],
  ['Le Parlement européen a voté la fin des voitures thermiques en 2035', 'published', '7', 4, 'none'],
];
const CASES = {};
SPEC.forEach(([title, status, investigator, requests, risk], i) => {
  const short = (0x8629aa50 + i).toString(16);
  CASES[short] = {
    kase: {
      short_id: short, public_id: `${short}-5f7e-466b-a483-ae5350be5b${80 + i}`, kind: 'fact_check', status, x_post_id: String(1850000000000000042n + BigInt(i)), title,
      priority: 0, assigned_to: investigator, published_url: status === 'published' && i === 7 ? `https://x.com/seat12a/status/18500000000000009${i}` : null,
      discord_thread_id: i % 2 ? '1314151617181920' : null, request_count: requests, risk, investigator_id: investigator, draft_id: null, version: 3 + i,
      created_at: at(1 + i % 3, 8), updated_at: at(3, 9),
    },
    framing: status === 'requested' || status === 'closed' ? null : {
      neutral_claim: `Le taux de chômage mesuré en France a été multiplié par deux entre octobre 2025 et septembre 2026.`,
      true_if: 'Le taux de chômage au sens du BIT (Insee) a doublé sur la période.', false_if: 'Le taux est stable ou a varié de moins de 10 % sur la période.',
      intuition: 'Probablement faux : le chiffre qui circule semble comparer deux indicateurs différents.',
      hypotheses: ['Confusion entre inscrits à France Travail et taux au sens du BIT', 'Comparaison d’un trimestre avec une moyenne annuelle'],
      framed_by: investigator === ME ? ME_NAME : 'Nora B.', research_started_at: i === 0 || i >= 1 && status !== 'requested' ? at(2, 14) : null, revisions: 1, updated_at: at(2, 11),
    },
    evidence: status === 'requested' || status === 'closed' ? [] : [
      { id: `e0000000-0000-4000-8000-0000000000${i}1`, side: 'refutes', summary: 'La série trimestrielle du taux de chômage au sens du BIT est stable autour de 7,4 % sur la période.', url: 'https://www.insee.fr/fr/statistiques/serie/001688526', quote: 'Le taux de chômage s’établit à 7,4 % de la population active.', source_rank: 'primary', origin: 'insee.fr', competent: true, stakeholder: false, discriminating: true, source_date: '2026-11-14', ai_assisted: false, conflict_of_interest: null, status: 'accepted', mine: investigator === ME, contributed_by: 'Nora B.', contributor_account_id: '901', decided_by: 'Nora B.', decision_reason: null, decided_at: at(2, 15), created_at: at(2, 15) },
      { id: `e0000000-0000-4000-8000-0000000000${i}2`, side: 'supports', summary: 'Le nombre d’inscrits en catégorie A à France Travail a augmenté de 12 % en un an.', url: 'https://dares.travail-emploi.gouv.fr/donnees/demandeurs-demploi-inscrits-a-france-travail', quote: null, source_rank: 'official', origin: 'dares.travail-emploi.gouv.fr', competent: true, stakeholder: false, discriminating: false, source_date: '2026-10-30', ai_assisted: false, conflict_of_interest: null, status: 'accepted', mine: false, contributed_by: 'Hugo L.', contributor_account_id: '902', decided_by: 'Nora B.', decision_reason: null, decided_at: at(2, 17), created_at: at(2, 16) },
      { id: `e0000000-0000-4000-8000-0000000000${i}3`, side: 'refutes', summary: 'Un éditorial affirme que la hausse est « invisible dans les statistiques officielles ».', url: 'https://example.org/editorial', quote: null, source_rank: 'press', origin: 'example.org', competent: false, stakeholder: true, discriminating: false, source_date: null, ai_assisted: true, conflict_of_interest: 'Le journal appartient à un parti politique.', status: 'proposed', mine: false, contributed_by: 'Léo P.', contributor_account_id: '904', decided_by: null, decision_reason: null, decided_at: null, created_at: at(3, 8) },
    ],
    notes: status === 'requested' || status === 'closed' ? [] : [
      { id: `a0000000-0000-4000-8000-0000000000${i}1`, text: 'Le chiffre compare deux indicateurs : les inscrits à France Travail et le taux de chômage de l’Insee. Ce dernier est stable à 7,4 %.', lang: 'fr', links: ['https://www.insee.fr/fr/statistiques/serie/001688526'], ai_assisted: false, conflict_of_interest: null, status: 'proposed', mine: false, contributed_by: 'Nora B.', contributor_account_id: '901', decided_by: null, decision_reason: null, decided_at: null, created_at: at(3, 9) },
    ],
    open: status === 'reviewing' ? verdictRow('submitted', '7', true) : status === 'investigating' && i === 0 ? verdictRow('draft', ME_NAME, false) : null,
    published: status === 'published' ? { ...verdictRow('published', '7', true), published_at: at(2, 12), validated_by: '8' } : null,
    reviews: [],
    history: [
      { from_status: null, to_status: 'requested', actor: 'Visiteuse anonyme', reason: null, created_at: at(1, 8) },
      ...(status !== 'requested' ? [{ from_status: 'requested', to_status: 'investigating', actor: investigator === ME ? ME_NAME : 'Nora B.', reason: null, created_at: at(2, 10) }] : []),
      ...(status === 'reviewing' || status === 'published' ? [{ from_status: 'investigating', to_status: 'reviewing', actor: 'Nora B.', reason: null, created_at: at(3, 7) }] : []),
      ...(status === 'published' ? [{ from_status: 'reviewing', to_status: 'published', actor: 'Maëlle R.', reason: null, created_at: at(3, 12) }] : []),
      ...(status === 'closed' ? [{ from_status: 'requested', to_status: 'closed', actor: 'Maëlle R.', reason: 'Doublon d’une vérification déjà publiée.', created_at: at(2, 9) }] : []),
    ],
  };
});
function verdictRow(status, by, tests) {
  return {
    public_id: `d0000000-0000-4000-8000-00000000000${status.length}`, version: 1, status, veracity: 'false', context_need: 'useful', context_types: ['missing_baseline'],
    note: 'Le taux de chômage au sens du BIT est stable à 7,4 % : le chiffre qui circule compare deux indicateurs différents.', note_lang: 'fr', links: ['https://www.insee.fr/fr/statistiques/serie/001688526'],
    fact_sheet: 'Ce qui est établi : la série de l’Insee est stable.\n\nCe que nous en concluons : l’affirmation est fausse au mot près.', would_change: 'Une révision de la série de l’Insee montrant un doublement.', certainty: 'very_likely',
    published_at: null, correction_kind: null, correction_reason: null, orientation: tests ? { scope: true, inverted_half_truth: true, sensitivity: true, framing: true, mirror: true, best_objection: true } : { scope: true, inverted_half_truth: true },
    drafted_by: by, validated_by: null, submitted_at: status === 'submitted' ? at(3, 7) : null,
  };
}
CASES['8629aa51'].open.drafted_by = '7';

const ALL = ['requested', 'investigating', 'reviewing', 'published', 'closed'];
const REASON = new Set(['requested:investigating', 'reviewing:investigating', 'requested:closed', 'investigating:closed', 'reviewing:closed', 'closed:requested']);
const GRAPH = { requested: ['investigating', 'closed'], investigating: ['requested', 'closed'], reviewing: ['investigating', 'closed'], closed: ['requested'], published: [] };

/* ---------- drafts and reference facts ---------- */
const DRAFTS = Array.from({ length: 30 }, (_, i) => {
  const c = SPEC[i % SPEC.length];
  const id = `d1a00000-0000-4000-8000-${String(1000000000000 + i).slice(1)}`;
  return {
    draft_id: id, seq: 300 - i, version: 2, status: 'pending', level: ['N1', 'N2', 'N3'][i % 3], depth: i % 2 ? 'standard' : 'deep', veracity: ['false', 'misleading', 'true', 'unverifiable'][i % 4],
    context_need: ['useful', 'necessary', 'none', 'necessary'][i % 4], context_types: i % 4 === 1 ? ['cherry_picking'] : [], confidence: [0.92, 0.78, 0.55][i % 3], confidence_band: ['high', 'medium', 'low'][i % 3],
    claim: { text_original: c[0], lang: 'fr', text_fr: c[0] }, content: { platform: 'x', external_id: String(1850000000000000100n + BigInt(i)), url: `https://x.com/i/status/${1850000000000000100n + BigInt(i)}`, lang: 'fr' },
    case: i % 3 === 0 ? { id: `${(0x8629aa50 + i % 8).toString(16)}-5f7e-466b-a483-ae5350be5b80`, short_id: (0x8629aa50 + i % 8).toString(16), status: 'requested', discord_thread_id: null } : null,
    notes: { fr: { text: 'Le taux de chômage au sens du BIT est stable à 7,4 %. Le chiffre qui circule compare deux indicateurs différents.', fact_sheet: 'Détail du calcul et des sources consultées, avec leurs limites.', origin: 'model' }, en: { text: 'The ILO unemployment rate is stable at 7.4%. The figure in circulation compares two different indicators.', fact_sheet: null, origin: 'translation' } },
    links: ['https://www.insee.fr/fr/statistiques/serie/001688526'],
    rationale: [{ assertion: 'Le taux de chômage au sens du BIT est de 7,4 % au troisième trimestre.', citations: [{ label: 'Insee, série 001688526', quote: 'Le taux de chômage s’établit à 7,4 % de la population active.', valid: true, lang: 'fr', translation_fr: null, source: { url: 'https://www.insee.fr/fr/statistiques/serie/001688526', publisher: 'Insee', title: 'Taux de chômage', tier: 'T1' } }, { label: null, quote: 'Unemployment is at 7.4%.', valid: false, lang: 'en', translation_fr: 'Le chômage est à 7,4 %.', source: { url: 'https://example.org/en', publisher: null, title: null, tier: 'T3' } }] }, { assertion: 'Les inscrits à France Travail ne mesurent pas le chômage.', citations: [] }],
    not_in_sources: ['Aucune source ne précise le calcul du chiffre qui circule.'], review_points: ['Vérifier que la série citée n’a pas été révisée.', 'Contrôler la date de publication.'],
    objection: { text: 'Les inscrits en catégorie A ont bien augmenté.', answer: 'C’est un autre indicateur, déjà mentionné dans la note.', severity: 'low' },
    critic: { verdict: 'agree', summary: 'Le second modèle confirme le verdict.', passed: true },
    checks: { citations_valid: false, language_ok: true, length_ok: true }, flags: { sensitive: i % 5 === 0, needs_second_opinion: false },
    sources: [{ url: 'https://www.insee.fr/fr/statistiques/serie/001688526', publisher: 'Insee', title: 'Taux de chômage', tier: 'T1' }, { url: 'https://example.org/en', publisher: null, title: null, tier: 'T3' }],
    drafted_at: `2026-12-0${1 + (i % 4)}T${String(8 + (i % 10)).padStart(2, '0')}:00:00Z`, notified_at: i % 4 === 0 ? null : at(3, 12),
    group: { id: 'g0000000-0000-4000-8000-000000000001', level: 'N2', members: 3 + (i % 4) }, other_posts: [], platforms: ['x'],
    reusable_verdict: i % 2 ? { id: 'v0000000-0000-4000-8000-000000000001', veracity: 'false', group_id: 'g0000000-0000-4000-8000-000000000009' } : null,
    reference_fact: i % 3 === 0 ? { indicator: 'chomage-taux', label: 'Taux de chômage au sens du BIT', value: '7.4', unit: '%', period_start: '2026-07-01', period_end: '2026-09-30', territory: 'FR', status: 'validated' } : null,
    band: i % 3 === 0 ? { band: '7–8 %', side: 'within', label: 'Entre 7 et 8 %' } : null, outdated: i === 2, external_factchecks: i % 3 === 0 ? [{ publisher: 'AFP Factuel', url: 'https://example.org/afp', rating: 'Faux' }] : [],
  };
});
const FACTS = [
  ['chomage-taux', 'Taux de chômage au sens du BIT', '7.4', '%', '2026-07-01', '2026-09-30', 'FR', 'Insee', 'validated'],
  ['inflation-annuelle', 'Inflation annuelle (IPC)', '1.9', '%', '2026-10-01', '2026-10-31', 'FR', 'Insee', 'validated'],
  ['prix-electricite', 'Prix réglementé de l’électricité (tarif bleu)', '0.2516', '€/kWh', '2026-08-01', '2026-12-31', 'FR', 'Commission de régulation de l’énergie', 'pending'],
  ['pib-croissance', 'Croissance du PIB, troisième trimestre', '0.3', '%', '2026-07-01', '2026-09-30', 'FR', 'Insee', 'pending'],
  ['temperature-moyenne', 'Température moyenne annuelle', '14.2', '°C', '2025-01-01', '2025-12-31', 'FR', 'Météo-France', 'rejected'],
].map(([indicator, label, value, unit, a, b, territory, source_name, status], i) => ({
  id: `f0000000-0000-4000-8000-00000000000${i + 1}`, indicator, label, definition_variant: i === 0 ? 'BIT, France hors Mayotte' : null, value, unit, unit_scale: null, period_start: a, period_end: b, territory,
  source_url: 'https://www.insee.fr/fr/statistiques/serie/001688526', source_name, published_at: '2026-11-14', next_publication: '2027-02-12', status, origin: 'manual', created_by: 'Nora B.',
  validated_by: status === 'validated' ? 'Maëlle R.' : null, validated_at: status === 'validated' ? at(1, 12) : null,
}));
const BANDS = [
  { id: 'b0000000-0000-4000-8000-000000000001', fact_id: FACTS[0].id, band: '7–8 %', side: 'within', label: 'Entre 7 et 8 %', veracity: 'true', context_need: 'none', context_types: [], source_verdict_id: null, status: 'active', validated_by: 'Maëlle R.', validated_at: at(1, 12), revoked_by: null, revoked_at: null },
  { id: 'b0000000-0000-4000-8000-000000000002', fact_id: FACTS[0].id, band: '≥ 14 %', side: 'above', label: 'Au moins le double', veracity: 'false', context_need: 'useful', context_types: ['missing_baseline'], source_verdict_id: null, status: 'active', validated_by: 'Maëlle R.', validated_at: at(1, 12), revoked_by: null, revoked_at: null },
];
const IN_PROGRESS = {
  requests: [
    { step: 'reading', status: 'running', run_at: at(4, 9), level: 'N3', platform: 'x', external_id: '1850000000000000321', url: 'https://x.com/i/status/1850000000000000321', requested_by: 'Camille D.', attempts: 1, last_error: null, created_at: at(4, 8) },
    { step: 'extracting', status: 'failed', run_at: at(4, 7), level: 'N3', platform: 'x', external_id: '1850000000000000322', url: null, requested_by: 'Nora B.', attempts: 3, last_error: 'Le post a été supprimé par son auteur.', created_at: at(3, 22) },
  ],
  investigations: [
    { id: 'i0000000-0000-4000-8000-000000000001', group_id: 'g1', level: 'N3', depth: 'deep', stage: 'recherche', round: 2, cost_usd: 0.84, claim: 'Le chômage a doublé en un an', platform: 'x', external_id: '1', url: null, requested_by: 'Camille D.', error: null, created_at: at(4, 6), updated_at: at(4, 9), job_status: 'running', job_run_at: null, job_attempts: 1, job_error: null },
    { id: 'i0000000-0000-4000-8000-000000000002', group_id: 'g2', level: 'N2', depth: 'standard', stage: 'assemblage', round: 1, cost_usd: 0.31, claim: null, platform: 'x', external_id: '1850000000000000400', url: 'https://x.com/i/status/1850000000000000400', requested_by: 'Hugo L.', error: 'Le modèle a refusé de répondre.', created_at: at(3, 20), updated_at: at(3, 21), job_status: 'failed', job_run_at: null, job_attempts: 3, job_error: 'Refus du modèle, repli épuisé.' },
  ],
};

export default async function handle({ p, url, method, me, perms, send, error, body }) {
  const isCase = p.match(/^\/v1\/cases\/([0-9a-f]{8})(?:\/(.*))?$/);
  const mine = isCase && CASES[isCase[1]];
  const relevant = p === '/v1/cases/queue' || p === '/v1/factcheck/in-progress' || p.startsWith('/v1/drafts') || p.startsWith('/v1/reference-facts') || (isCase && mine && !/^discussion.*$/.test(isCase[2] ?? ''));
  if (!relevant || (isCase?.[2] === 'details' && !me)) return false;   // public detail: the shared mock answers visitors
  if (!me) return error(401, 'TWR-AUTH-007'), true;
  const need = (perm) => (perms.includes(perm) ? false : (error(403, 'TWR-AUTH-005'), true));
  const ok = (data, status = 200) => (send(status, data), true);
  const fail = (status, code) => (error(status, code), true);

  if (p === '/v1/cases/queue') {
    if (need('cases:read')) return true;
    const limit = Number(url.searchParams.get('limit') ?? 50), offset = Number(url.searchParams.get('offset') ?? 0);
    const rows = Object.values(CASES).filter((c) => c.kase.status === 'requested').map((c) => {
      const k = c.kase, requests = 10 * Math.log(1 + k.request_count), risk = k.risk === 'none' ? 0 : 25, age = 8, reach = 4 * Math.log10(1 + k.request_count * 900);
      return { case: k, score: { requests, reach, risk, age, adjustment: k.priority, total: requests + reach + risk + age + k.priority } };
    }).sort((a, b) => b.score.total - a.score.total);
    return ok(rows.slice(offset, offset + limit));
  }
  if (p === '/v1/factcheck/in-progress') return need('cases:read') || ok(IN_PROGRESS);

  if (p === '/v1/drafts' && method === 'GET') {
    if (need('cases:read')) return true;
    const limit = Number(url.searchParams.get('limit') ?? 50), before = url.searchParams.get('before_id'), notified = url.searchParams.get('notified');
    let rows = DRAFTS.filter((d) => d.status === 'pending' && (before === null || d.seq < Number(before)) && (notified !== 'false' || !d.notified_at));
    return ok(rows.slice(0, limit));
  }
  let m = p.match(/^\/v1\/drafts\/([^/]+)(\/review)?$/);
  if (m) {
    const d = DRAFTS.find((x) => x.draft_id === m[1]);
    if (!d) return fail(404, 'TWR-FCK-007');
    if (!m[2]) return need('cases:read') || ok(d);
    if (method !== 'POST') return false;
    const b = await body();
    if (!perms.includes('cases:review') && !perms.includes('cases:decide')) return fail(403, 'TWR-AUTH-005');
    if (d.status !== 'pending') return fail(409, 'TWR-FCK-008');
    if (b.expected_version != null && b.expected_version !== d.version) return fail(409, 'TWR-GEN-003');
    if (!['accept', 'edit', 'reject'].includes(b.decision) || (b.decision === 'reject' && !b.reason)) return fail(422, 'TWR-FCK-009');
    if (b.decision === 'reject' && !perms.includes('cases:decide')) return fail(403, 'TWR-AUTH-005');
    if (b.decision === 'edit') { d.veracity = b.veracity ?? d.veracity; if (b.note_text) d.notes[b.note_lang ?? 'fr'] = { text: b.note_text, fact_sheet: null, origin: 'human' }; }
    d.version += 1;
    let outcome = 'endorsed';
    if (b.decision === 'reject') { outcome = 'rejected'; d.status = 'rejected'; } else if (perms.includes('cases:decide')) { outcome = 'validated'; d.status = 'validated'; }
    return ok({ outcome, draft: d });
  }

  if (p === '/v1/reference-facts' && method === 'GET') {
    if (need('cases:read')) return true;
    const st = url.searchParams.get('status');
    return ok(FACTS.filter((f) => !st || f.status === st));
  }
  if (p === '/v1/reference-facts' && method === 'POST') {
    if (need('reference_facts:write')) return true;
    const b = await body();
    if (!b.indicator || !b.label || b.value === undefined || !b.source_url) return fail(422, 'TWR-FCK-026');
    const f = { id: `f0000000-0000-4000-8000-0000000001${String(FACTS.length).padStart(2, '0')}`, definition_variant: b.definition_variant ?? null, unit_scale: b.unit_scale ?? null, next_publication: b.next_publication ?? null,
      indicator: b.indicator, label: b.label, value: String(b.value), unit: b.unit, period_start: b.period_start, period_end: b.period_end, territory: b.territory, source_url: b.source_url, source_name: b.source_name, published_at: b.published_at,
      status: 'pending', origin: 'manual', created_by: ME_NAME, validated_by: null, validated_at: null };
    FACTS.unshift(f);
    return ok(f, 201);
  }
  m = p.match(/^\/v1\/reference-facts\/([^/]+)(?:\/(bands|validate|reject))?$/);
  if (m) {
    const f = FACTS.find((x) => x.id === m[1]);
    if (!f) return fail(404, 'TWR-FCK-026');
    if (!m[2]) return need('cases:read') || ok(f);
    if (m[2] === 'bands') return need('cases:read') || ok(BANDS.filter((x) => x.fact_id === f.id));
    if (need('reference_facts:validate')) return true;
    if (m[2] === 'reject') { const b = await body(); if (!b.reason) return fail(422, 'TWR-DOS-022'); f.status = 'rejected'; return ok(f); }
    f.status = 'validated'; f.validated_by = ME_NAME; f.validated_at = now();
    return ok(f);
  }

  /* ---------- one fact-check ---------- */
  const c = mine, k = c.kase, sub = isCase[2] ?? '';
  const investigator = k.investigator_id === ME;
  const log = (to, reason = null, from = k.status) => c.history.push({ from_status: from, to_status: to, actor: ME_NAME, reason, created_at: now() });
  const bump = () => { k.version += 1; k.updated_at = now(); };
  const wrote = (v) => v && v.drafted_by === ME_NAME;

  if (sub === '' && method === 'GET') return need('cases:read') || ok(k);
  if (sub === 'details') {
    /* the public detail of the workspace, consistent with this module's state (the shared mock's version is a static published case) */
    if (need('cases:read')) return true;
    const { MOCK_CASE_ROWS, mockDetails } = await import('../tower-mock.js');
    const base = MOCK_CASE_ROWS.find((r) => r.short_id === k.short_id);
    const full = mockDetails(base), live = k.status === 'published';
    return ok({ ...full, status: k.status, priority: k.priority, assigned_to: k.assigned_to ? 'Équipe de test' : null, published_url: k.published_url,
      under_investigation: ['requested', 'investigating', 'reviewing'].includes(k.status), verdict_state: live ? 'current' : c.open ? 'draft' : null,
      veracity: live ? full.veracity : null, context_need: live ? full.context_need : null, verdict: live ? full.verdict : null, note: live ? full.note : null,
      timeline: c.history.map((h) => ({ status: h.to_status, at: h.created_at, from_status: h.from_status, actor: h.actor, reason: h.reason })),
      internal: { discord_thread_id: k.discord_thread_id ?? null, draft_id: null, verdict_status: c.open?.status ?? (live ? 'published' : null), confidence: 0.87, level: 'N3', version: k.version, opened_by: 'Radar' } });
  }
  if (sub === 'history') return need('cases:read') || ok(c.history);
  if (sub === 'instruction') {
    if (need('cases:read')) return true;
    const review = perms.includes('cases:review');
    return ok({ framing: c.framing, evidence: c.evidence.filter((e) => review || e.status !== 'rejected').map((e) => (review ? e : { ...e, contributed_by: null, contributor_account_id: null })), notes: c.notes });
  }
  if (sub === 'verdict' && method === 'GET') {
    if (need('cases:read')) return true;
    const review = perms.includes('cases:review');
    return ok({ case: k.short_id, published: c.published, open: review ? c.open : null, reviews: review ? c.reviews : [], premortem_suggested: k.risk !== 'none', under_investigation: ['requested', 'investigating', 'reviewing'].includes(k.status) });
  }
  const b = method === 'GET' ? {} : await body();
  const expect = () => b.expected_version != null && b.expected_version !== k.version;

  if (sub === 'framing' && method === 'PUT') {
    if (need('cases:review')) return true;
    if (k.status !== 'investigating') return fail(409, 'TWR-DOS-002');
    if (!investigator) return fail(403, 'TWR-DOS-014');
    if (!b.neutral_claim || !b.true_if || !b.false_if || !b.intuition || (b.hypotheses ?? []).length < 2) return fail(422, 'TWR-DOS-011');
    if (c.framing?.research_started_at && !b.reason) return fail(422, 'TWR-DOS-012');
    c.framing = { neutral_claim: b.neutral_claim, true_if: b.true_if, false_if: b.false_if, intuition: b.intuition, hypotheses: b.hypotheses, framed_by: ME_NAME, research_started_at: c.framing?.research_started_at ?? null, revisions: (c.framing?.revisions ?? 0) + 1, updated_at: now() };
    c.history.push({ from_status: k.status, to_status: k.status, actor: ME_NAME, reason: b.reason ?? null, created_at: now(), kind: 'framing' });
    return ok(c.framing);
  }
  if (sub === 'evidence' && method === 'POST') {
    if (need('cases:contribute')) return true;
    if (!['requested', 'investigating'].includes(k.status)) return fail(409, 'TWR-DOS-002');
    if (investigator && !c.framing) return fail(409, 'TWR-DOS-010');
    if (!b.summary || !['refutes', 'supports'].includes(b.side)) return fail(422, 'TWR-DOS-013');
    const accepted = investigator;
    const e = { id: `e0000000-0000-4000-8000-${String(Date.now()).slice(-12)}`, side: b.side, summary: b.summary, url: b.url ?? null, quote: b.quote ?? null, source_rank: b.source_rank, origin: b.origin || (b.url ? new URL(b.url).hostname : 'inconnue'),
      competent: b.competent ?? true, stakeholder: b.stakeholder ?? false, discriminating: b.discriminating ?? true, source_date: b.source_date ?? null, ai_assisted: !!b.ai_assisted, conflict_of_interest: b.conflict_of_interest ?? null,
      status: accepted ? 'accepted' : 'proposed', mine: true, contributed_by: ME_NAME, contributor_account_id: ME, decided_by: accepted ? ME_NAME : null, decision_reason: null, decided_at: accepted ? now() : null, created_at: now() };
    c.evidence.push(e);
    if (accepted && c.framing && !c.framing.research_started_at) c.framing.research_started_at = now();
    return ok(e, 201);
  }
  m = sub.match(/^(evidence|notes)\/([^/]+)\/decision$/);
  if (m && method === 'POST') {
    if (!investigator && need('cases:decide')) return true;
    const item = (m[1] === 'evidence' ? c.evidence : c.notes).find((x) => x.id === m[2]);
    if (!item) return fail(404, 'TWR-DOS-024');
    if (item.status !== 'proposed') return fail(409, 'TWR-DOS-025');
    if (!b.accept && !b.reason) return fail(422, 'TWR-DOS-022');
    item.status = b.accept ? 'accepted' : 'rejected'; item.decided_by = ME_NAME; item.decision_reason = b.reason ?? null; item.decided_at = now();
    if (b.accept && m[1] === 'evidence' && c.framing && !c.framing.research_started_at) c.framing.research_started_at = now();
    return ok(item);
  }
  if (sub === 'notes' && method === 'POST') {
    if (need('cases:contribute')) return true;
    if (!['requested', 'investigating', 'reviewing'].includes(k.status)) return fail(409, 'TWR-DOS-002');
    if (!b.text?.trim()) return fail(422, 'TWR-DOS-013');
    const n = { id: `a0000000-0000-4000-8000-${String(Date.now()).slice(-12)}`, text: b.text, lang: b.lang, links: b.links ?? [], ai_assisted: !!b.ai_assisted, conflict_of_interest: b.conflict_of_interest ?? null, status: 'proposed', mine: true, contributed_by: ME_NAME, contributor_account_id: ME, decided_by: null, decision_reason: null, decided_at: null, created_at: now() };
    c.notes.push(n);
    return ok(n, 201);
  }
  if (sub === 'verdict' && method === 'PUT') {
    if (need('cases:review')) return true;
    if (k.status !== 'investigating') return fail(409, 'TWR-DOS-002');
    if (!investigator) return fail(403, 'TWR-DOS-014');
    if (!c.framing) return fail(409, 'TWR-DOS-010');
    if (c.open?.status === 'submitted') return fail(409, 'TWR-DOS-002');
    const needs = { true: ['none', 'useful'], misleading: ['necessary'], false: ['none', 'useful', 'necessary'], unverifiable: ['useful', 'necessary'] }[b.veracity];
    if (!needs || !needs.includes(b.context_need) || (b.veracity === 'misleading' && !(b.context_types ?? []).length) || !b.note || !b.would_change) return fail(422, 'TWR-DOS-015');
    c.open = { public_id: 'd0000000-0000-4000-8000-000000000009', version: 1, status: 'draft', veracity: b.veracity, context_need: b.context_need, context_types: b.context_types ?? [], note: b.note, note_lang: b.note_lang, links: b.links ?? [], fact_sheet: b.fact_sheet ?? null,
      would_change: b.would_change, certainty: b.certainty, published_at: null, correction_kind: null, correction_reason: null, orientation: b.orientation ?? {}, drafted_by: ME_NAME, validated_by: null, submitted_at: null };
    return ok(c.open);
  }
  if (sub === 'verdict/submit' && method === 'POST') {
    if (need('cases:review')) return true;
    if (!investigator) return fail(403, 'TWR-DOS-014');
    if (k.status !== 'investigating' || !c.open) return fail(409, 'TWR-DOS-021');
    if (!['scope', 'inverted_half_truth', 'sensitivity', 'framing', 'mirror', 'best_objection'].every((t) => c.open.orientation?.[t])) return fail(422, 'TWR-DOS-016');
    const acc = c.evidence.filter((e) => e.status === 'accepted');
    if (['true', 'false'].includes(c.open.veracity) && !(acc.some((e) => e.source_rank === 'primary') || new Set(acc.map((e) => e.origin)).size >= 2)) return fail(422, 'TWR-DOS-017');
    c.open.status = 'submitted'; c.open.submitted_at = now(); c.reviews = [];
    log('reviewing'); k.status = 'reviewing'; bump();
    return ok(k);
  }
  if (sub === 'reviews' && method === 'POST') {
    if (need('cases:review')) return true;
    if (k.status !== 'reviewing' || !c.open) return fail(409, 'TWR-DOS-021');
    if (wrote(c.open)) return fail(403, 'TWR-DOS-018');
    if (!b.best_objection?.trim()) return fail(422, 'TWR-DOS-019');
    if (b.decision === 'approve' && (!b.objection_answer || !['scope', 'inverted_half_truth', 'sensitivity', 'framing', 'mirror', 'best_objection'].every((t) => b.orientation?.[t]))) return fail(422, 'TWR-DOS-019');
    if (b.decision === 'request_changes' && !b.comment) return fail(422, 'TWR-DOS-019');
    const r = { decision: b.decision, reviewer: ME_NAME, best_objection: b.best_objection, objection_answer: b.objection_answer ?? null, orientation: b.orientation ?? {}, premortem: b.premortem ?? null, comment: b.comment ?? null, premortem_suggested: k.risk !== 'none', created_at: now() };
    c.reviews.push(r);
    if (b.decision === 'request_changes') { c.open.status = 'draft'; log('investigating', b.comment); k.status = 'investigating'; bump(); }
    return ok(r, 201);
  }
  if (sub === 'validate' && method === 'POST') {
    if (need('cases:decide')) return true;
    if (k.status !== 'reviewing' || !c.open) return fail(409, 'TWR-DOS-021');
    if (wrote(c.open)) return fail(403, 'TWR-DOS-018');
    if (!c.reviews.some((r) => r.decision === 'approve')) return fail(409, 'TWR-DOS-020');
    c.published = { ...c.open, status: 'published', published_at: now(), validated_by: ME_NAME }; c.open = null;
    log('published', b.reason ?? null); k.status = 'published'; bump();
    return ok(k);
  }
  if (sub === 'transitions' && method === 'POST') {
    if (expect()) return fail(409, 'TWR-GEN-003');
    const to = b.to;
    if (['reviewing', 'published'].includes(to) || !GRAPH[k.status]?.includes(to)) return fail(409, 'TWR-DOS-002');
    if (REASON.has(`${k.status}:${to}`) && !b.reason?.trim()) return fail(422, 'TWR-DOS-022');
    const perm = k.status === 'requested' && to === 'investigating' ? 'cases:review' : to === 'closed' && k.status !== 'requested' ? 'cases:decide' : to === 'requested' && k.status === 'investigating' ? (investigator ? 'cases:review' : 'queue:manage') : k.status === 'reviewing' ? 'cases:review' : 'queue:manage';
    if (need(perm)) return true;
    log(to, b.reason ?? null);
    if (to === 'investigating' && k.status === 'requested') k.investigator_id = ME;
    if (to === 'requested') k.investigator_id = null;
    k.status = to; bump();
    return ok(k);
  }
  if (sub === 'queue' && method === 'POST') {
    if (need('queue:manage')) return true;
    if (!b.reason?.trim() || (b.adjustment == null && b.risk == null && b.reach == null)) return fail(422, 'TWR-DOS-023');
    if (b.adjustment != null) k.priority = b.adjustment;
    if (b.risk != null) k.risk = b.risk;
    c.history.push({ from_status: k.status, to_status: k.status, actor: ME_NAME, reason: b.reason, created_at: now(), kind: 'queue' });
    bump();
    return ok({ case: k, score: { requests: 1, reach: 1, risk: 0, age: 1, adjustment: k.priority, total: 3 + k.priority } });
  }
  if (sub === 'publish' && method === 'POST') {
    if (need('cases:publish')) return true;
    if (k.status !== 'published') return fail(409, 'TWR-DOS-002');
    if (expect()) return fail(409, 'TWR-GEN-003');
    if (!/^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+/.test(b.url ?? '')) return fail(422, 'TWR-DOS-003');
    k.published_url = b.url; bump();
    return ok(k);
  }
  if (sub === 'corrections' && method === 'POST') {
    if (need('cases:decide')) return true;
    if (k.status !== 'published' || !c.published) return fail(409, 'TWR-DOS-002');
    if (!b.reason?.trim()) return fail(422, 'TWR-DOS-022');
    const changed = b.veracity !== c.published.veracity;
    if ((b.kind === 'verdict_change') !== changed) return fail(422, 'TWR-DOS-026');
    c.published = { ...c.published, ...b, version: c.published.version + 1, status: 'published', published_at: now(), correction_kind: b.kind, correction_reason: b.reason, validated_by: ME_NAME };
    c.history.push({ from_status: 'published', to_status: 'published', actor: ME_NAME, reason: b.reason, created_at: now(), kind: 'correction' });
    bump();
    return ok(c.published, 201);
  }
  if (sub === 'ai-request' && method === 'POST') {
    if (need('factcheck:ai_request')) return true;
    if (!['requested', 'investigating'].includes(k.status)) return fail(409, 'TWR-DOS-002');
    const duplicate = c.notes.some((n) => n.ai_assisted && n.status === 'proposed');
    if (!duplicate) c.notes.push({ id: `a0000000-0000-4000-8000-${String(Date.now()).slice(-12)}`, text: 'Résultat de l’enquête automatique : le taux de chômage au sens du BIT est stable sur la période.', lang: 'fr', links: [], ai_assisted: true, conflict_of_interest: null, status: 'proposed', mine: false, contributed_by: null, contributor_account_id: null, decided_by: null, decision_reason: null, decided_at: null, created_at: now() });
    return ok({ job_id: duplicate ? null : 'job-1', duplicate }, 202);
  }
  return false;
}
