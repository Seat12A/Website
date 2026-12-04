/*
 * Badge types. The OpenAPI schema types the badge, request, report, affiliation, history, key and import rows only as
 * `object`; these are read from docs/tower/badges.md and events.md. Every field outside `public_id`/`status` is read
 * defensively (see `ref()`), because the exact shape is not pinned down by the reference.
 */
export interface AccountRef { platform: string; external_id: string; handle?: string | null; label?: string | null }

/** Reads an account reference from a nested object or from flat fields. */
export function ref(x: any, fallback?: any): AccountRef | null {
  const a = x ?? fallback
  if (!a) return null
  const id = a.external_id ?? a.id
  if (id == null) return null
  return { platform: a.platform ?? "x", external_id: String(id), handle: a.handle ?? null, label: a.label ?? a.display_name ?? null }
}

export type BadgeStatus = "active" | "revoked" | "blocked"
export interface BadgeRow {
  public_id: string; account: AccountRef; status: BadgeStatus; category: string | null; label: string | null; logo_url: string | null
  expertise: string | null; note: string | null; source: string; wikidata_qid: string | null; granted_by?: string | null
  ended_by?: string | null; end_reason?: string | null; version: number; handle?: string | null
  created_at?: string | null; updated_at?: string | null; granted_at?: string | null; ended_at?: string | null
}
/** The badge list and detail rows, whatever the nesting. */
export function badgeRow(r: any): BadgeRow {
  return { ...r, account: ref(r.account, r) ?? { platform: "x", external_id: "" }, category: r.category === "personality" ? "verified" : r.category ?? null }
}

export interface BadgeRequest {
  public_id: string; kind: "badge" | "affiliation"; status: "pending" | "approved" | "rejected"; account: AccountRef | null; org: AccountRef | null
  category: string | null; title: string | null; justification: string | null; contact: string | null; evidence_urls: string[]
  created_at: string | null; decided_by?: string | null; decided_at?: string | null; note?: string | null
}
export const badgeRequest = (r: any): BadgeRequest => ({ ...r, account: ref(r.account), org: ref(r.org), evidence_urls: r.evidence_urls ?? [], category: r.category === "personality" ? "verified" : r.category ?? r.requested_category ?? null })

export interface BadgeReport {
  public_id: string; status: "open" | "resolved" | "dismissed"; account: AccountRef | null; reason: string; comment: string | null
  created_at: string | null; resolved_by?: string | null; resolved_at?: string | null; note?: string | null
}
export const badgeReport = (r: any): BadgeReport => ({ ...r, account: ref(r.account) })

export interface Affiliation {
  public_id: string; status: "pending" | "active" | "rejected" | "revoked" | "expired"; member: AccountRef | null; org: AccountRef | null
  title: string | null; is_primary: boolean; source?: string | null; validated_by?: string | null; validated_at?: string | null; expires_at?: string | null
}
export const affiliation = (r: any): Affiliation => ({ ...r, member: ref(r.member), org: ref(r.org), is_primary: !!(r.is_primary ?? r.primary) })

export interface HistoryEvent { id?: string; action: string; actor: string | null; source?: string | null; reason?: string | null; changes?: Record<string, unknown> | null; created_at: string }
export interface OrgKey { public_id: string; label: string | null; created_at: string | null; revoked_at?: string | null; last_used_at?: string | null }
export interface ImportRun { scope: string; status: string; started_at?: string | null; created_at?: string | null; finished_at?: string | null; error?: string | null; batches_done?: number | null; batches_total?: number | null }

/** Categories an organisation key can be created for (the ones affiliations can point to: docs/tower/badges.md, Affiliations). */
export const AFFILIABLE = ["organization", "media", "institutional"]
export const SOURCES = ["manual", "request", "wikidata", "x_government"]
export const PLATFORMS = ["x", "bluesky", "threads", "mastodon", "youtube", "tiktok", "telegram", "web"]
export const REPORT_REASONS = ["wrong_category", "not_eligible", "impersonation", "wrong_affiliation", "other"]
export const AFFILIATION_STATUSES = ["pending", "active", "rejected", "revoked", "expired"]
export const isHttps = (u: string) => { try { return new URL(u).protocol === "https:" } catch { return false } }
