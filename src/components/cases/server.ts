/* Server side of the workspace pages: what /fact-checks and /fact-checks/<id> render first (list + detail). */
import { ApiError, CASE_ID, caseDetails, isNotFound, searchCases } from "@/lib/tower.js"
import { apiParams, PER_PAGE, readFilters } from "./filters"
import type { CaseDetails, DetailSeed, ListData } from "./types"

export async function loadWorkspace(url: URL, id: string | null, locale: string) {
  const filters = readFilters(url.searchParams)
  const list = searchCases({ ...apiParams(filters, false), page: 1, per_page: PER_PAGE }).then(
    (r: any): ListData => ({ items: r.items ?? [], total: r.total ?? 0, pages: r.pages ?? 0, page: 1, failed: false }),
    (e: unknown): ListData => {
      console.error("Tower unavailable for the fact-check list", e instanceof ApiError ? `${e.status} ${e.code} ${e.requestId}` : e)
      return { items: [], total: 0, pages: 0, page: 1, failed: true }
    },
  )
  const detail: Promise<DetailSeed> = !id ? Promise.resolve({ state: "none", data: null })
    : !CASE_ID.test(id) ? Promise.resolve({ state: "missing", data: null })
    : caseDetails(id.toLowerCase(), locale).then(
      (d: CaseDetails): DetailSeed => ({ state: "ok", data: d }),
      (e: unknown): DetailSeed => {
        if (isNotFound(e)) return { state: "missing", data: null }
        console.error("Tower unavailable for a fact-check", e instanceof ApiError ? `${e.status} ${e.code} ${e.requestId}` : e)
        return { state: "failed", data: null }
      },
    )
  return { filters, list: await list, detail: await detail }
}
