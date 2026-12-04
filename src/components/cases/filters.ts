/*
 * The filters of the fact-check list (no JSX, shared by the server page and the island): what the address carries,
 * what Tower is asked, and the address a state makes. The default state (published, newest, nothing else) is an
 * address without any parameter.
 */

export const VERACITIES = ["false", "misleading", "mostly_true", "true", "unverifiable"] as const
export const CONTEXT_NEEDS = ["none", "useful", "necessary"] as const
export const CLAIM_TYPES = [
  "statistic", "historical_fact", "quote", "legal_text", "ongoing_situation", "procedure", "record", "conduct",
  "accusation", "prediction", "opinion", "causal", "other",
] as const
export const SORTS = ["newest", "oldest", "relevance"] as const
/* The team's status tabs (`all` = no status filter). Visitors only ever see published fact-checks. */
export const STATUS_TABS = ["published", "investigating", "reviewing", "requested", "closed", "all"] as const

export type Sort = (typeof SORTS)[number]
export const PER_PAGE = 20

export interface Filters {
  q: string
  veracity: string[]
  claimType: string[]
  contextNeed: string
  sort: Sort
  status: string
}

export const defaultSort = (q: string): Sort => (q ? "relevance" : "newest")

export function readFilters(params: URLSearchParams): Filters {
  const q = (params.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 200)
  const pick = (key: string, allowed: readonly string[]) => [...new Set(params.getAll(key))].filter((v) => allowed.includes(v))
  const sort = params.get("sort") ?? ""
  const status = params.get("status") ?? "published"
  const need = params.get("context_need") ?? ""
  return {
    q,
    veracity: pick("veracity", VERACITIES),
    claimType: pick("claim_type", CLAIM_TYPES),
    contextNeed: (CONTEXT_NEEDS as readonly string[]).includes(need) ? need : "",
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as Sort) : defaultSort(q),
    status: (STATUS_TABS as readonly string[]).includes(status) ? status : "published",
  }
}

/** The query string of the address for a state ("" when it is the default one). */
export function filtersToSearch(f: Filters): string {
  const p = new URLSearchParams()
  if (f.q) p.set("q", f.q)
  f.veracity.forEach((v) => p.append("veracity", v))
  f.claimType.forEach((v) => p.append("claim_type", v))
  if (f.contextNeed) p.set("context_need", f.contextNeed)
  if (f.sort !== defaultSort(f.q)) p.set("sort", f.sort)
  if (f.status !== "published") p.set("status", f.status)
  const s = p.toString()
  return s ? `?${s}` : ""
}

/** The parameters of GET /v1/cases/search. Only the team may filter by status (Tower ignores it for visitors). */
export function apiParams(f: Filters, staff: boolean): Record<string, unknown> {
  return {
    q: f.q,
    veracity: f.veracity,
    claim_type: f.claimType,
    context_need: f.contextNeed,
    sort: f.sort,
    status: staff && f.status !== "all" ? f.status : "",
  }
}

/** Filters that narrow the list (the status tab and the sort are not counted). */
export const activeCount = (f: Filters) => f.veracity.length + f.claimType.length + (f.contextNeed ? 1 : 0)
export const isFiltered = (f: Filters) => activeCount(f) > 0 || !!f.q
/** A key that changes whenever the list has to be asked again. */
export const filtersKey = (f: Filters, staff: boolean) => `${staff ? "s" : "v"}${filtersToSearch(f)}`
