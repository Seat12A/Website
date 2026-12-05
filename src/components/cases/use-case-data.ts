/*
 * Data of the workspace in the browser: the list (search, filters, "load more") and the detail of the selected
 * fact-check. Both start from what the server rendered. Details already loaded stay in a Map so that back/forward and
 * revisits are instant, and a row is prefetched when the pointer reaches it. Responses that arrive after a newer
 * request was made are ignored.
 */
import * as React from "react"
import { call, qs } from "@/lib/tower-browser"
import { apiParams, filtersKey, PER_PAGE, type Filters } from "./filters"
import type { CaseDetails, CaseSummary, CaseVerdictInfo, DetailSeed, ListData } from "./types"

/* ---------- details ---------- */

export type DetailState =
  | { id: string; status: "loading"; data: null; error?: unknown }
  | { id: string; status: "ok"; data: CaseDetails }
  | { id: string; status: "missing" | "failed"; data: null; error?: unknown }

const detailCache = new Map<string, CaseDetails>()
const inflight = new Map<string, Promise<CaseDetails>>()
const cacheKey = (id: string, locale: string, staff: boolean) => `${staff ? "s" : "v"}:${locale}:${id}`

const fetchDetails = (id: string, locale: string, staff: boolean) => {
  const key = cacheKey(id, locale, staff)
  let p = inflight.get(key)
  if (!p) {
    p = call<CaseDetails>("GET", `/v1/cases/${encodeURIComponent(id)}/details${qs({ lang: locale })}`)
      .then((d) => { detailCache.set(key, d); return d })
      .finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

/** Loads the details of a fact-check into the cache (pointer over a row). Errors are ignored. */
export function prefetchCase(id: string, locale: string, staff: boolean) {
  if (!detailCache.has(cacheKey(id, locale, staff))) fetchDetails(id, locale, staff).catch(() => {})
}

/**
 * The details of `id`. `seed` is what the server rendered for the first address. `ready` is false while the session is
 * unknown: the team sees more than visitors (unpublished cases, internal fields), so once a team member is known the
 * details are asked again with the session, keeping the old ones on screen meanwhile.
 */
export function useCaseDetail(id: string | null, seed: DetailSeed, locale: string, staff: boolean, signedIn: boolean) {
  const [state, setState] = React.useState<DetailState | null>(() => {
    if (!id) return null
    if (seed.state === "ok" && seed.data) { detailCache.set(cacheKey(id, locale, false), seed.data); return { id, status: "ok", data: seed.data } }
    if (seed.state === "missing" || seed.state === "failed") return { id, status: seed.state, data: null }
    return { id, status: "loading", data: null }
  })
  const seq = React.useRef(0)

  const load = React.useCallback((target: string, force: boolean) => {
    const mine = ++seq.current
    const key = cacheKey(target, locale, staff)
    const hit = detailCache.get(key)
    if (hit && !force) { setState({ id: target, status: "ok", data: hit }); return }
    setState((prev) => (prev?.id === target && prev.status === "ok" ? prev : { id: target, status: "loading", data: null }))
    fetchDetails(target, locale, staff).then(
      (d) => { if (mine === seq.current) setState({ id: target, status: "ok", data: d }) },
      (e) => { if (mine === seq.current) setState((prev) => (prev?.id === target && prev.status === "ok" ? prev : { id: target, status: e?.status === 404 || e?.status === 422 ? "missing" : "failed", data: null, error: e })) },
    )
  }, [locale, staff])

  /* a change of address; a first render that already holds the server's answer needs no request, unless a signed-in
     person may see more than the server could */
  const first = React.useRef(true)
  React.useEffect(() => {
    const isFirst = first.current
    first.current = false
    if (!id) { seq.current++; setState(null); return }
    const seeded = isFirst && seed.state === "ok" && !staff
    const retry = isFirst && (seed.state === "missing" || seed.state === "failed") && signedIn
    if (seeded) return
    if (isFirst && (seed.state === "missing" || seed.state === "failed") && !signedIn) return
    load(id, retry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, staff, signedIn, locale])

  const reload = React.useCallback(() => (id ? load(id, true) : undefined), [id, load])
  return { state, reload }
}

/* The verdict of the instruction circuit: the correction of a published verdict, or "being re-examined". */
const verdictCache = new Map<string, CaseVerdictInfo | null>()
export function useCaseVerdict(id: string | null) {
  const [info, setInfo] = React.useState<CaseVerdictInfo | null>(id ? (verdictCache.get(id) ?? null) : null)
  React.useEffect(() => {
    if (!id) { setInfo(null); return }
    if (verdictCache.has(id)) { setInfo(verdictCache.get(id) ?? null); return }
    setInfo(null)
    let alive = true
    call<CaseVerdictInfo>("GET", `/v1/cases/${encodeURIComponent(id)}/verdict`)
      .then((v) => { verdictCache.set(id, v); if (alive) setInfo(v) }, () => { verdictCache.set(id, null) })
    return () => { alive = false }
  }, [id])
  return info
}

/* ---------- list ---------- */

export interface ListState {
  items: CaseSummary[]
  total: number
  pages: number
  page: number
  loading: boolean
  loadingMore: boolean
  failed: boolean
}

/**
 * The list for `filters`. `initial` is the server's page 1 for `initialFilters`; it is kept while nothing else was asked.
 * `ready` is false until the session is known; a team member always asks again (more rows, internal fields).
 */
export function useCaseList(initial: ListData, initialFilters: Filters, filters: Filters, staff: boolean, ready: boolean) {
  const [state, setState] = React.useState<ListState>({ ...initial, loading: false, loadingMore: false })
  const seq = React.useRef(0)
  const served = React.useRef(filtersKey(initialFilters, false))   // what `state` currently holds the answer of
  const key = filtersKey(filters, staff)

  const fetchPage = React.useCallback(async (page: number, f: Filters) => {
    const res = await call<{ items: CaseSummary[]; total: number; pages: number; page: number }>(
      "GET", `/v1/cases/search${qs({ ...apiParams(f, staff), page, per_page: PER_PAGE })}`)
    return res
  }, [staff])

  const firstFetch = React.useRef(true)
  React.useEffect(() => {
    if (!ready) return
    const isFirst = firstFetch.current
    firstFetch.current = false
    if (key === served.current && !(isFirst && staff)) return
    const mine = ++seq.current
    setState((s) => ({ ...s, loading: true, failed: false }))
    fetchPage(1, filters).then(
      (r) => { if (mine !== seq.current) return; served.current = key; setState({ items: r.items, total: r.total, pages: r.pages, page: 1, loading: false, loadingMore: false, failed: false }) },
      () => { if (mine === seq.current) setState((s) => ({ ...s, items: [], total: 0, pages: 0, page: 1, loading: false, failed: true })) },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready])

  const loadMore = React.useCallback(() => {
    if (state.loadingMore || state.loading || state.page >= state.pages) return
    const mine = ++seq.current
    const next = state.page + 1
    setState((s) => ({ ...s, loadingMore: true }))
    fetchPage(next, filters).then(
      (r) => { if (mine === seq.current) setState((s) => {
        const seen = new Set(s.items.map((c) => c.short_id))
        return { ...s, items: [...s.items, ...r.items.filter((c) => !seen.has(c.short_id))], total: r.total, pages: r.pages, page: next, loadingMore: false }
      }) },
      () => { if (mine === seq.current) setState((s) => ({ ...s, loadingMore: false, failed: true })) },
    )
  }, [state.loadingMore, state.loading, state.page, state.pages, fetchPage, filters])

  /* a fact-check changed (team action): its row follows without asking the whole list again */
  const patch = React.useCallback((d: CaseDetails) => {
    setState((s) => ({ ...s, items: s.items.map((c) => (c.short_id === d.short_id ? { ...c, title: d.title ?? c.title, status: d.status, veracity: d.veracity, context_need: d.context_need, verdict_state: d.verdict_state, assigned_to: d.assigned_to, priority: d.priority, published_at: d.published_at, updated_at: d.updated_at } : c)) }))
  }, [])

  return { state, loadMore, patch }
}
