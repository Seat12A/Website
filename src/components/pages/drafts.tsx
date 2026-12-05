/* The drafts of fact-checks waiting for review (GET /v1/drafts), newest first, paged with before_id = seq. */
import * as React from "react"
import { ChevronRightIcon, RefreshCwIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { AccessGate, ListSkeleton, LoadError, useLoad } from "@/components/cases/staff/shared"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call, qs } from "@/lib/tower-browser"

export interface DraftSummary {
  draft_id: string; seq: number; version: number; status: string; level: string; depth: string | null; veracity: string; context_need: string
  confidence: number | null; confidence_band: string | null; claim: { text_original?: string | null; lang?: string | null; text_fr?: string | null }
  case: { id: string; short_id?: string | null; status: string } | null; group?: { id: string; level: string; members: number } | null
  drafted_at: string | null; notified_at: string | null
}

const LIMIT = 25

export function DraftsPage({ locale, sidebarOpen }: PageProps) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="drafts" breadcrumb={[{ key: "nav.drafts" }]}>
      <Drafts />
    </AppShell>
  )
}

function Drafts() {
  const { t, f, locale } = useI18n()
  const [cursors, setCursors] = React.useState<(number | null)[]>([null])   // before_id of each page visited
  const [filter, setFilter] = React.useState("all")
  const before = cursors[cursors.length - 1]
  const load = useLoad(() => call<DraftSummary[]>("GET", `/v1/drafts${qs({ limit: LIMIT, before_id: before, notified: filter === "new" ? false : undefined })}`), [before, filter])
  const rows = load.data
  return (
    <PageBody wide>
      <PageHeader title={t("staff.drafts.title")} description={t("staff.drafts.description")}
        actions={<Button variant="outline" size="sm" onClick={load.reload} disabled={load.loading}>{load.loading ? <Spinner data-icon="inline-start" /> : <RefreshCwIcon data-icon="inline-start" />}{t("staff.common.refresh")}</Button>} />
      <AccessGate permission="cases:read">
        <div className="flex flex-col gap-4">
          <ToggleGroup type="single" variant="outline" spacing={0} value={filter} onValueChange={(v) => { if (v) { setFilter(v); setCursors([null]) } }} aria-label={t("staff.drafts.filter")}>
            <ToggleGroupItem value="all">{t("staff.drafts.filterAll")}</ToggleGroupItem>
            <ToggleGroupItem value="new">{t("staff.drafts.filterNew")}</ToggleGroupItem>
          </ToggleGroup>
          {!rows ? (load.error ? <LoadError error={load.error} onRetry={load.reload} /> : <ListSkeleton />) : !rows.length && cursors.length === 1 ? (
            <Empty><EmptyHeader><EmptyTitle>{t("staff.drafts.emptyTitle")}</EmptyTitle><EmptyDescription>{t("staff.drafts.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
          ) : (
            <>
              {load.error && <LoadError error={load.error} onRetry={load.reload} />}
              <div className="max-h-[70dvh] overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible">
                <Table className="min-w-[48rem] tabular-nums">
                  <TableHeader>
                    <TableRow>
                      {(["claim", "outcome", "confidence", "group", "drafted"] as const).map((k) => <TableHead key={k} className="sticky top-0 z-10 bg-background">{t(`staff.drafts.columns.${k}`)}</TableHead>)}
                      <TableHead className="sticky top-0 z-10 w-12 bg-background"><span className="sr-only">{t("staff.common.open")}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((d) => (
                      <TableRow key={d.draft_id}>
                        <TableCell className="max-w-md whitespace-normal">
                          <a href={`/brouillons/${d.draft_id}`} className="font-medium text-pretty underline-offset-4 hover:underline">{d.claim.text_fr ?? d.claim.text_original ?? t("common.unknown")}</a>
                          <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                            <span>{t("staff.drafts.level", { level: d.level })}</span>
                            {d.case && <span>{d.case.short_id ?? d.case.id}</span>}
                            {d.case && <span>{valueLabel(t, locale, "caseStatus", d.case.status)}</span>}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-normal"><div className="flex flex-col items-start gap-1"><VerdictBadge veracity={d.veracity} /><span className="text-xs text-muted-foreground">{valueLabel(t, locale, "contextNeed", d.context_need)}</span></div></TableCell>
                        <TableCell>{d.confidence_band ? <Badge variant="outline">{t(`staff.draft.bands.${d.confidence_band}`)}</Badge> : <span className="text-muted-foreground">{t("common.none")}</span>}</TableCell>
                        <TableCell>{d.group ? t("staff.drafts.members", { count: d.group.members }) : <span className="text-muted-foreground">{t("common.none")}</span>}</TableCell>
                        <TableCell><time dateTime={d.drafted_at ?? undefined} title={f.dateTime(d.drafted_at)}>{f.relative(d.drafted_at)}</time>{!d.notified_at && <Badge variant="secondary" className="ms-2">{t("staff.drafts.new")}</Badge>}</TableCell>
                        <TableCell className="text-end"><Button variant="ghost" size="icon-sm" asChild><a href={`/brouillons/${d.draft_id}`} aria-label={t("staff.common.open")}><ChevronRightIcon /></a></Button></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Button variant="outline" size="sm" disabled={cursors.length === 1} onClick={() => setCursors(cursors.slice(0, -1))}>{t("common.previous")}</Button>
                <span className="text-xs text-muted-foreground tabular-nums">{t("common.page", { page: cursors.length, pages: rows.length === LIMIT ? `${cursors.length}+` : cursors.length })}</span>
                <Button variant="outline" size="sm" disabled={rows.length < LIMIT} onClick={() => setCursors([...cursors, rows[rows.length - 1].seq])}>{t("common.next")}</Button>
              </div>
            </>
          )}
        </div>
      </AccessGate>
    </PageBody>
  )
}
