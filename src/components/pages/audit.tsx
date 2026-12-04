/* /equipe/journal: the audit log (GET /v1/audit, audit:read, a critical permission). Older entries by `next_before`. */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { AuditSheet, AuditTable } from "@/components/admin/audit"
import { LoadError, PageGate, PageSkeleton } from "@/components/admin/guard"
import type { AuditEntry, AuditPage as Page } from "@/components/admin/types"
import { useAdminError, useDebounced } from "@/components/admin/use-load"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"

const LIMIT = 50

export function AuditPage(props: PageProps) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="audit" breadcrumb={[{ key: "nav.audit" }]}>
      <Audit />
    </AppShell>
  )
}

function Audit() {
  const { t } = useI18n()
  return (
    <PageBody wide>
      <PageHeader title={t("admin.audit.title")} description={t("admin.audit.description")} />
      <PageGate permission="audit:read" needsCritical><AuditLog /></PageGate>
    </PageBody>
  )
}

function AuditLog() {
  const { t } = useI18n()
  const message = useAdminError()
  const initial = React.useMemo(() => new URLSearchParams(location.search), [])
  const [filters, setFilters] = React.useState({
    account_id: initial.get("account_id") ?? "", action: initial.get("action") ?? "", target_type: initial.get("target_type") ?? "",
    target_id: initial.get("target_id") ?? "", outcome: initial.get("outcome") ?? "all",
  })
  const debounced = useDebounced(filters)
  const [items, setItems] = React.useState<AuditEntry[]>([])
  const [next, setNext] = React.useState<string | null>(null)
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading")
  const [error, setError] = React.useState<unknown>(null)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [entry, setEntry] = React.useState<AuditEntry | null>(null)

  const fetchPage = React.useCallback((before?: string | null) => {
    const f = debounced
    return call<Page>("GET", `/v1/audit${qs({
      account_id: /^\d+$/.test(f.account_id.trim()) ? f.account_id.trim() : null, action: f.action.trim(), target_type: f.target_type.trim(),
      target_id: f.target_id.trim(), outcome: f.outcome === "all" ? null : f.outcome, before, limit: LIMIT,
    })}`)
  }, [debounced])
  const start = React.useCallback(() => {
    setState("loading")
    fetchPage().then((p) => { setItems(p.items); setNext(p.next_before); setState("ready") }, (e) => { setError(e); setState("error") })
  }, [fetchPage])
  React.useEffect(start, [start])

  async function more() {
    setLoadingMore(true)
    try { const p = await fetchPage(next); setItems((i) => [...i, ...p.items]); setNext(p.next_before) }
    catch (e) { toast.error(message(e)) } finally { setLoadingMore(false) }
  }

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement>) => setFilters((f) => ({ ...f, [k]: e.target.value }))
  const active = Object.entries(filters).some(([k, v]) => (k === "outcome" ? v !== "all" : v !== ""))

  return (
    <div className="flex flex-col gap-4">
      <div role="search" className="grid grid-cols-2 gap-2 lg:grid-cols-[11rem_1fr_1fr_1fr_10rem_auto]">
        <Input inputMode="numeric" value={filters.account_id} onChange={set("account_id")} placeholder={t("admin.audit.filters.account")} aria-label={t("admin.audit.filters.account")} />
        <Input value={filters.action} maxLength={64} onChange={set("action")} placeholder={t("admin.audit.filters.action")} aria-label={t("admin.audit.filters.action")} />
        <Input value={filters.target_type} maxLength={64} onChange={set("target_type")} placeholder={t("admin.audit.filters.targetType")} aria-label={t("admin.audit.filters.targetType")} />
        <Input value={filters.target_id} maxLength={128} onChange={set("target_id")} placeholder={t("admin.audit.filters.targetId")} aria-label={t("admin.audit.filters.targetId")} />
        <Select value={filters.outcome} onValueChange={(v) => setFilters((f) => ({ ...f, outcome: v }))}>
          <SelectTrigger aria-label={t("admin.audit.columns.outcome")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("admin.audit.outcome.all")}</SelectItem>
              <SelectItem value="done">{t("admin.audit.outcome.done")}</SelectItem>
              <SelectItem value="denied">{t("admin.audit.outcome.denied")}</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button variant="ghost" disabled={!active} onClick={() => setFilters({ account_id: "", action: "", target_type: "", target_id: "", outcome: "all" })}>{t("common.clearFilters")}</Button>
      </div>

      {state === "loading" ? <PageSkeleton />
        : state === "error" ? <LoadError error={error} onRetry={start} />
        : items.length === 0 ? (
          <Empty className="border">
            <EmptyHeader><EmptyTitle>{t("admin.audit.emptyTitle")}</EmptyTitle><EmptyDescription>{t("admin.audit.emptyDescription")}</EmptyDescription></EmptyHeader>
          </Empty>
        ) : (
          <div className="rounded-2xl border"><AuditTable items={items} onSelect={setEntry} /></div>
        )}
      {state === "ready" && next && (
        <Button variant="outline" className="w-fit" onClick={more} disabled={loadingMore}>{loadingMore && <Spinner data-icon="inline-start" />}{t("admin.audit.older")}</Button>
      )}
      <AuditSheet entry={entry} onClose={() => setEntry(null)} />
    </div>
  )
}
