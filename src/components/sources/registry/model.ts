/* Registry types (docs/tower/api-reference.md: EntryOut, VersionOut) and the closed lists the forms offer. */

export interface RegistryEntry {
  id: string; domain: string; publisher: string; tier: string; kind: string; country: string | null; reason: string | null
  origin: string; version: number; aliases: string[]; qid: string | null
  controlled_by: string | null; controlled_by_qid: string | null; controlled_by_aliases: string[]; control_origin: string | null
  statutory_independence: boolean; independence_basis: string | null; active: boolean
  updated_by: string | null; updated_at: string | null; reviewed_at: string | null
}

export interface RegistryVersion { version: number; change: string; reason: string | null; changed_by: string; created_at: string; snapshot: Record<string, unknown> }

/*
 * ASSUMPTION: the API documents `tier` as a free string (max 16) and the document that lists the levels
 * (factcheck/sources.md) is not in docs/tower. These are the values Tower's own defaults use ("primary" is the
 * default of a country source); any other value found in the data is shown and offered as is.
 */
export const KNOWN_TIERS = ["primary", "secondary", "tertiary"]

/* Suggestions only (free text, max 32 characters in the API). */
export const KIND_SUGGESTIONS = ["government", "statistics_office", "media", "news_agency", "academic", "ngo", "company", "other"]

/* The external criteria that can back a statutory independence (docs/tower/api.md, Lot 6). */
export const INDEPENDENCE_BASES = ["imf_sdds", "imf_sdds_plus", "ess_peer_review", "statute"] as const

export const tierVariant = (tier: string) => (tier === "primary" ? "default" : tier === "secondary" ? "secondary" : "outline") as "default" | "secondary" | "outline"
