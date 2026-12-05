/*
 * Server-side client for the public API of 12A Tower (docs/api-tower.md). Only used in server-rendered pages: the
 * browser never calls Tower, so there is no CORS to configure for Vercel preview domains, and no token anywhere (the
 * public routes need none; a staff token would expose unpublished data, so never add one here).
 *
 * TOWER_API_URL (optional, not secret) points to another instance, e.g. a local mock: see tools/pages.js.
 *
 * A case is named by its short id (`short_id`, 8 hex characters or one more on a collision): it is what links carry.
 * Tower still accepts the full UUID (`public_id`) during the transition, and matches short ids exactly, never by prefix.
 */

const API = (process.env.TOWER_API_URL || import.meta.env.TOWER_API_URL || 'https://api.seat12a.org').replace(/\/+$/, '');
const TIMEOUT_MS = 8000;

/* The address the browser uses for the calls that need a signed-in person (src/lib/tower-browser.ts). */
export const TOWER_URL = API;

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message ?? `HTTP ${status}`);
    this.status = status;
    this.code = body?.error?.code ?? null;             // stable code, e.g. "TWR-DOS-001": test this, never `message`
    this.details = body?.error?.details ?? {};
    this.requestId = body?.error?.request_id ?? null;
  }
}

/* Query string with repeated keys for arrays (?veracity=false&veracity=misleading). Empty values are skipped. */
export function query(params = {}) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const v of Array.isArray(value) ? value : [value]) {
      if (v == null || v === '') continue;
      qs.append(key, String(v));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export async function get(path, params) {
  let res;
  try {
    res = await fetch(`${API}${path}${query(params)}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw Object.assign(new ApiError(0, null), { cause: err });   // network error or timeout
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body;
}

export const isNotFound = (e) => e instanceof ApiError && (e.code === 'TWR-DOS-001' || e.code === 'TWR-GEN-001' || e.status === 404);

/* What Tower accepts as a case id: a short id (8 hex characters or more) or a full UUID. */
export const CASE_ID = /^(?:[0-9a-f]{8,32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/* ---------- Cases ---------- */

/** Published cases matching `filters` (docs/api-tower.md §3.1). */
export function searchCases(filters) {
  return get('/v1/cases/search', filters);
}

/** Aggregated counts for the same filters (§3.3). */
export function caseStats(filters) {
  return get('/v1/cases/stats', filters);
}

/** Everything for the page of a case (§3.2), by short id or UUID; `lang` = language of the note (the visitor's). Throws ApiError (see isNotFound) when unknown or unpublished. */
export function caseDetails(caseId, lang = 'fr') {
  return get(`/v1/cases/${encodeURIComponent(caseId)}/details`, { lang });
}

/** The discussion of a published case (§3.5), oldest message first. */
export function caseDiscussion(caseId) {
  return get(`/v1/cases/${encodeURIComponent(caseId)}/discussion`, { limit: 200 });
}

/** The published verdict of the instruction circuit (§3.6): correction kind and reason, `under_investigation`. */
export function caseVerdict(caseId) {
  return get(`/v1/cases/${encodeURIComponent(caseId)}/verdict`);
}

/** The public correction log (§3.6), newest first; `before` = id of the last entry seen. */
export function corrections(params) {
  return get('/v1/corrections', params);
}

/* ---------- A post ---------- */

/** unverified, in_progress or verified for a content (§4.1); `case` is only given when verified. */
export function factcheckStatus(platform, externalId) {
  return get('/v1/factcheck/status', { platform, external_id: externalId });
}


/** Current verdicts on a post (§4). Throws ApiError TWR-FCK-013 when the post has none. */
export function postVerdict(platform, externalId) {
  return get(`/v1/content/${encodeURIComponent(platform)}/${encodeURIComponent(externalId)}/verdict`, { lang: 'fr' });
}

/* ---------- HTTP cache for the pages that read Tower ---------- */

/* Tower answers with max-age=300: Vercel's CDN keeps the rendered page as long, and serves a stale copy while it
   renders a new one. Browsers always revalidate. Errors are never cached. */
export const CACHE_OK = 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600';
export const CACHE_NOT_FOUND = 'public, max-age=0, s-maxage=60';
export const CACHE_NONE = 'no-store';
