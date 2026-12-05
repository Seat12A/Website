/*
 * The fact-check workspace: the list on the left, the selected fact-check on the right (below lg: one or the other).
 * /fact-checks and /fact-checks/<short_id> render this same island. The server renders the first list and the first
 * detail (indexable, works without JavaScript); then selecting a row changes the address with pushState and loads the
 * details in the browser, filters live in the query string, and the back button works (popstate).
 */
import * as React from "react"
import { AppShell, type PageProps } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { CaseDetailPane, TABS, type Tab } from "@/components/cases/case-detail"
import { CaseList } from "@/components/cases/case-list"
import { defaultSort, filtersToSearch, readFilters, type Filters } from "@/components/cases/filters"
import type { DetailSeed, ListData } from "@/components/cases/types"
import { prefetchCase, useCaseDetail, useCaseList } from "@/components/cases/use-case-data"
import { WorkspaceProvider } from "@/components/cases/workspace-context"
import { useI18n } from "@/i18n/react"
import { quote } from "@/lib/format"
import { cn } from "@/lib/utils"

type Props = PageProps & { initialId: string | null; filters: Filters; list: ListData; detail: DetailSeed }

export function FactChecksPage(props: Props) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="fact-checks" breadcrumb={[{ key: "nav.factChecks" }]} fill>
      <Workspace {...props} />
    </AppShell>
  )
}

const idFromPath = () => location.pathname.match(/^\/fact-checks\/([0-9a-f-]{8,36})\/?$/i)?.[1]?.toLowerCase() ?? null
/* no tab in the address: "auto" (the detail pane picks: Instruction for the team on a fact-check in progress, else Aperçu) */
const tabFromHash = (): Tab => { const h = location.hash.slice(1).split("/")[0] as Tab; return TABS.includes(h) ? h : "auto" }
const isEditable = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

function Workspace({ initialId, filters: initialFilters, list: initialList, detail: seed }: Props) {
  const { t, locale } = useI18n()
  const { has, status } = useSession()
  const staff = has("cases:read")
  const [id, setId] = React.useState(initialId)
  const [filters, setFilters] = React.useState(initialFilters)
  const [tab, setTab] = React.useState<Tab>("auto")
  const searchRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)

  const { state: detail, reload } = useCaseDetail(id, seed, locale, staff, status === "signed-in")
  const { state: list, loadMore, patch } = useCaseList(initialList, initialFilters, filters, staff, status !== "loading")

  const latest = React.useRef({ id, filters, tab })
  latest.current = { id, filters, tab }
  const href = (nid: string | null, f: Filters, tb: Tab) => `/fact-checks${nid ? `/${nid}` : ""}${filtersToSearch(f)}${tb === "auto" ? "" : `#${tb}`}`

  React.useEffect(() => { setTab(tabFromHash()) }, [])
  React.useEffect(() => {
    const onPop = () => { setId(idFromPath()); setFilters(readFilters(new URLSearchParams(location.search))); setTab(tabFromHash()) }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  const open = React.useCallback((nid: string | null, mode: "push" | "replace" = "push") => {
    const { filters: f, tab: tb } = latest.current
    history[mode === "push" ? "pushState" : "replaceState"](null, "", href(nid, f, tb))
    setId(nid)
  }, [])
  const onFilters = React.useCallback((patchF: Partial<Filters>) => {
    const { filters: cur, id: cid, tab: tb } = latest.current
    const next = { ...cur, ...patchF }
    if ("q" in patchF && cur.sort === defaultSort(cur.q)) next.sort = defaultSort(next.q)
    if (next.sort === "relevance" && !next.q) next.sort = "newest"
    history.replaceState(null, "", href(cid, next, tb))
    setFilters(next)
  }, [])
  const onTab = React.useCallback((tb: Tab) => {
    setTab(tb)
    const { filters: f, id: cid } = latest.current
    history.replaceState(null, "", href(cid, f, tb))
  }, [])

  const onOpen = React.useCallback((nid: string, e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    open(nid)
  }, [open])
  const onHover = React.useCallback((nid: string) => prefetchCase(nid, locale, staff), [locale, staff])

  const items = list.items
  const index = id ? items.findIndex((c) => c.short_id === id) : -1
  const prev = index > 0 ? items[index - 1].short_id : null
  const next = index >= 0 && index < items.length - 1 ? items[index + 1].short_id : null

  /* keep the selected row in view; follow the details into the row (team actions) */
  React.useEffect(() => { if (id) document.getElementById(`case-${id}`)?.scrollIntoView({ block: "nearest" }) }, [id, items.length])
  React.useEffect(() => { if (detail?.data) patch(detail.data) }, [detail?.data, patch])
  React.useEffect(() => {
    const d = detail?.data
    const claim = d ? (d.claim?.text ?? d.title) : null
    document.title = `${claim ? quote(locale, claim) : t("cases.metaTitle")} · Seat 12A`
  }, [detail?.data, locale, t])

  /* j/k and arrows move the selection, / searches, Esc leaves the search box */
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (isEditable(e.target)) return
      if (document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]')) return
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); return }
      const arrows = (e.key === "ArrowDown" || e.key === "ArrowUp") && listRef.current?.contains(e.target as Node)
      const dir = e.key === "j" || (arrows && e.key === "ArrowDown") ? 1 : e.key === "k" || (arrows && e.key === "ArrowUp") ? -1 : 0
      if (!dir) return
      const { id: cid } = latest.current
      const i = cid ? items.findIndex((c) => c.short_id === cid) : -1
      const target = items[Math.min(items.length - 1, Math.max(0, i < 0 ? 0 : i + dir))]
      if (!target) return
      e.preventDefault()
      open(target.short_id, "replace")
      if (arrows) requestAnimationFrame(() => document.getElementById(`case-${target.short_id}`)?.focus())
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [items, open])

  const ctx = React.useMemo(() => ({ openCase: (nid: string) => open(nid) }), [open])
  const onChanged = React.useCallback(() => reload(), [reload])

  return (
    <WorkspaceProvider value={ctx}>
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1 max-lg:[&>[data-panel]]:grow-100! max-lg:[&>[data-panel]:has(>.hide-m)]:hidden!">
        <ResizablePanel id="list" defaultSize="25%" minSize="20%" maxSize="40%" className={cn(id && "hide-m")}>
          <div ref={listRef} className="h-full">
            <CaseList filters={filters} onFilters={onFilters} list={list} selectedId={id} staff={staff} searchRef={searchRef}
              onOpen={onOpen} onHover={onHover} onLoadMore={loadMore} />
          </div>
        </ResizablePanel>
        <ResizableHandle className="max-lg:hidden" />
        <ResizablePanel id="detail" defaultSize="75%" minSize="40%" className={cn(!id && "hide-m")}>
          <CaseDetailPane id={id} state={detail} tab={tab} onTab={onTab} prev={prev} next={next}
            onSelect={(nid) => open(nid)} onBack={() => open(null)} onChanged={onChanged}
            onRequest={() => { location.href = "/demander" }} onRetry={reload} />
        </ResizablePanel>
      </ResizablePanelGroup>
    </WorkspaceProvider>
  )
}
