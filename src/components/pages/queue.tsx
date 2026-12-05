/*
 * The single queue of fact-checks to take (GET /v1/cases/queue, score in the open) and what is being prepared by the
 * pipeline (GET /v1/factcheck/in-progress: requests being read, investigations not yet assembled into a draft).
 */
import * as React from "react"
import { ArrowUpRightIcon, RefreshCwIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Spinner } from "@/components/ui/spinner"
import { AccessGate, ExtLink, ListSkeleton, LoadError, useDecimal, useLoad, type CaseOut } from "@/components/cases/staff/shared"
import { useI18n } from "@/i18n/react"
import { LOCALE_TAGS } from "@/i18n/config"
import { valueLabel } from "@/lib/format"
import { call, qs } from "@/lib/tower-browser"

interface Score { requests: number; reach: number; risk: number; age: number; adjustment: number; total: number }
interface QueueEntry { case: CaseOut; score: Score }
interface PendingRequest { step: string; status: string; run_at: string; level: string | null; platform: string | null; external_id: string | null; url: string | null; requested_by: string; attempts: number; last_error: string | null; created_at: string }
interface Investigation { id: string; group_id: string; level: string; depth: string; stage: string; round: number; cost_usd: number; claim: string | null; platform: string | null; external_id: string | null; url: string | null; requested_by: string; error: string | null; created_at: string; updated_at: string; job_status: string | null; job_run_at: string | null; job_attempts: number; job_error: string | null }
interface InProgress { requests: PendingRequest[]; investigations: Investigation[] }

const PAGE = 50
const HEAD = "sticky top-0 z-10 bg-background"
/* The table's own scroller is the frame: the header sticks inside it. */
const FRAME = "max-h-[70dvh] overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible"

export function QueuePage({ locale, sidebarOpen }: PageProps) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="queue" breadcrumb={[{ key: "nav.queue" }]}>
      <Queue />
    </AppShell>
  )
}

function Queue() {
  const { t } = useI18n()
  const [offset, setOffset] = React.useState(0)
  const queue = useLoad(() => call<QueueEntry[]>("GET", `/v1/cases/queue${qs({ limit: PAGE, offset })}`), [offset])
  const progress = useLoad(() => call<InProgress>("GET", "/v1/factcheck/in-progress?limit=50"), [])
  const refreshing = queue.loading || progress.loading
  const refresh = () => { queue.reload(); progress.reload() }
  const preparing = progress.data ? progress.data.requests.length + progress.data.investigations.length : 0
  return (
    <PageBody wide>
      <PageHeader title={t("staff.queue.title")} description={t("staff.queue.description")}
        actions={<Button variant="outline" size="sm" onClick={refresh} disabled={refreshing}>{refreshing ? <Spinner data-icon="inline-start" /> : <RefreshCwIcon data-icon="inline-start" />}{t("staff.common.refresh")}</Button>} />
      <AccessGate permission="cases:read">
        <Tabs defaultValue="queue" className="gap-4">
          <TabsList>
            <TabsTrigger value="queue">{t("staff.queue.tabQueue")}{queue.data && <span className="ms-1.5 text-muted-foreground tabular-nums">{queue.data.length}{queue.data.length === PAGE ? "+" : ""}</span>}</TabsTrigger>
            <TabsTrigger value="preparing">{t("staff.queue.tabPreparing")}{progress.data && <span className="ms-1.5 text-muted-foreground tabular-nums">{preparing}</span>}</TabsTrigger>
          </TabsList>
          <TabsContent value="queue"><QueueTable load={queue} offset={offset} setOffset={setOffset} /></TabsContent>
          <TabsContent value="preparing"><Preparing load={progress} /></TabsContent>
        </Tabs>
      </AccessGate>
    </PageBody>
  )
}

function QueueTable({ load, offset, setOffset }: { load: ReturnType<typeof useLoad<QueueEntry[]>>; offset: number; setOffset: (n: number) => void }) {
  const { t, f } = useI18n()
  const num = useDecimal()
  if (!load.data) return load.error ? <LoadError error={load.error} onRetry={load.reload} /> : <ListSkeleton />
  const rows = load.data
  if (!rows.length && offset === 0) {
    return <Empty><EmptyHeader><EmptyTitle>{t("staff.queue.emptyTitle")}</EmptyTitle><EmptyDescription>{t("staff.queue.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
  }
  return (
    <div className="flex flex-col gap-4">
      {load.error ? <LoadError error={load.error} onRetry={load.reload} /> : null}
      <div className={FRAME}>
        <Table className="min-w-[44rem] tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead className={`${HEAD} w-24 text-end`}>{t("staff.queue.score")}</TableHead>
              <TableHead className={HEAD}>{t("staff.queue.claim")}</TableHead>
              <TableHead className={`${HEAD} text-end`}>{t("staff.queue.requests")}</TableHead>
              <TableHead className={HEAD}>{t("staff.queue.age")}</TableHead>
              <TableHead className={HEAD}>{t("staff.queue.risk")}</TableHead>
              <TableHead className={`${HEAD} w-12`}><span className="sr-only">{t("staff.common.open")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ case: c, score }) => (
              <TableRow key={c.short_id}>
                <TableCell className="text-end">
                  <HoverCard openDelay={100}>
                    <HoverCardTrigger asChild><button type="button" className="rounded-sm font-medium underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">{num(score.total)}</button></HoverCardTrigger>
                    <HoverCardContent className="w-64">
                      <p className="mb-2 text-sm font-medium">{t("staff.queue.scoreTitle")}</p>
                      <dl className="flex flex-col gap-1 text-sm">
                        {(["requests", "reach", "risk", "age", "adjustment"] as const).map((k) => (
                          <div key={k} className="flex justify-between gap-4"><dt className="text-muted-foreground">{t(`staff.queue.parts.${k}`)}</dt><dd>{num(score[k])}</dd></div>
                        ))}
                        <div className="flex justify-between gap-4 border-t pt-1 font-medium"><dt>{t("staff.queue.parts.total")}</dt><dd>{num(score.total)}</dd></div>
                      </dl>
                      <p className="mt-2 text-xs text-muted-foreground">{t("staff.queue.scoreHelp")}</p>
                    </HoverCardContent>
                  </HoverCard>
                </TableCell>
                <TableCell className="max-w-md whitespace-normal">
                  <a href={`/fact-checks/${c.short_id}`} className="font-medium text-pretty underline-offset-4 hover:underline">{c.title ?? t("staff.queue.untitled", { id: c.x_post_id ?? c.short_id })}</a>
                  <span className="block text-xs text-muted-foreground">{c.short_id}</span>
                </TableCell>
                <TableCell className="text-end">{f.number(c.request_count ?? 0)}</TableCell>
                <TableCell><time dateTime={c.created_at} title={f.dateTime(c.created_at)}>{f.relative(c.created_at)}</time></TableCell>
                <TableCell>{c.risk && c.risk !== "none" ? <Badge variant="destructive">{t(`staff.risk.${c.risk}`)}</Badge> : <span className="text-muted-foreground">{t("staff.risk.none")}</span>}</TableCell>
                <TableCell className="text-end">
                  <Button variant="ghost" size="icon-sm" asChild><a href={`/fact-checks/${c.short_id}`} aria-label={t("staff.common.open")}><ArrowUpRightIcon /></a></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {(offset > 0 || rows.length === PAGE) && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("common.previous")}</Button>
          <span className="text-xs text-muted-foreground tabular-nums">{t("staff.queue.range", { from: offset + 1, to: offset + rows.length })}</span>
          <Button variant="outline" size="sm" disabled={rows.length < PAGE} onClick={() => setOffset(offset + PAGE)}>{t("common.next")}</Button>
        </div>
      )}
    </div>
  )
}

function Post({ url, platform, id }: { url: string | null; platform: string | null; id: string | null }) {
  const { t, locale } = useI18n()
  if (url) return <ExtLink url={url} className="inline-flex max-w-56 items-center gap-1 text-primary underline-offset-4 hover:underline" />
  return <span className="text-muted-foreground">{id ? `${valueLabel(t, locale, "platforms", platform)} ${id}` : t("common.unknown")}</span>
}

const jobVariant = (s: string | null) => (s === "failed" ? "destructive" : s === "running" ? "default" : "outline")

function Preparing({ load }: { load: ReturnType<typeof useLoad<InProgress>> }) {
  const { t, f, locale } = useI18n()
  const money = React.useMemo(() => new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency: "USD" }), [locale])
  if (!load.data) return load.error ? <LoadError error={load.error} onRetry={load.reload} /> : <ListSkeleton />
  const { requests, investigations } = load.data
  if (!requests.length && !investigations.length) {
    return <Empty><EmptyHeader><EmptyTitle>{t("staff.preparing.emptyTitle")}</EmptyTitle><EmptyDescription>{t("staff.preparing.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
  }
  return (
    <div className="flex flex-col gap-8">
      {load.error ? <LoadError error={load.error} onRetry={load.reload} /> : null}
      <section className="flex flex-col gap-3">
        <div><h2 className="text-base font-semibold">{t("staff.preparing.requests")}</h2><p className="text-sm text-muted-foreground">{t("staff.preparing.requestsHelp")}</p></div>
        {requests.length ? (
          <div className={FRAME}>
            <Table className="min-w-[44rem] tabular-nums">
              <TableHeader><TableRow>
                <TableHead className={HEAD}>{t("staff.preparing.post")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.step")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.status")}</TableHead>
                <TableHead className={`${HEAD} text-end`}>{t("staff.preparing.attempts")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.requestedBy")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.since")}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {requests.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell><Post url={r.url} platform={r.platform} id={r.external_id} /></TableCell>
                    <TableCell>{t(`staff.preparing.steps.${r.step}`)}</TableCell>
                    <TableCell className="whitespace-normal">
                      <Badge variant={jobVariant(r.status)}>{t(`staff.preparing.statuses.${r.status}`)}</Badge>
                      {r.last_error && <span className="mt-1 block max-w-64 text-xs text-destructive text-pretty">{r.last_error}</span>}
                    </TableCell>
                    <TableCell className="text-end">{f.number(r.attempts)}</TableCell>
                    <TableCell>{r.requested_by}</TableCell>
                    <TableCell><time dateTime={r.created_at} title={f.dateTime(r.created_at)}>{f.relative(r.created_at)}</time></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : <p className="text-sm text-muted-foreground">{t("staff.preparing.noRequests")}</p>}
      </section>
      <section className="flex flex-col gap-3">
        <div><h2 className="text-base font-semibold">{t("staff.preparing.investigations")}</h2><p className="text-sm text-muted-foreground">{t("staff.preparing.investigationsHelp")}</p></div>
        {investigations.length ? (
          <div className={FRAME}>
            <Table className="min-w-[48rem] tabular-nums">
              <TableHeader><TableRow>
                <TableHead className={HEAD}>{t("staff.preparing.claim")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.stage")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.status")}</TableHead>
                <TableHead className={`${HEAD} text-end`}>{t("staff.preparing.round")}</TableHead><TableHead className={`${HEAD} text-end`}>{t("staff.preparing.cost")}</TableHead><TableHead className={HEAD}>{t("staff.preparing.updated")}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {investigations.map((r) => {
                  const error = r.error ?? r.job_error
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-sm whitespace-normal">
                        <span className="block text-pretty">{r.claim ?? <Post url={r.url} platform={r.platform} id={r.external_id} />}</span>
                        <span className="text-xs text-muted-foreground">{t("staff.preparing.levelDepth", { level: r.level, depth: r.depth })}</span>
                      </TableCell>
                      <TableCell>{r.stage}</TableCell>
                      <TableCell className="whitespace-normal">
                        {r.job_status ? <Badge variant={jobVariant(r.error ? "failed" : r.job_status)}>{t(`staff.preparing.statuses.${r.error ? "failed" : r.job_status}`, {})}</Badge> : <Badge variant={r.error ? "destructive" : "outline"}>{t(r.error ? "staff.preparing.statuses.failed" : "staff.preparing.statuses.running")}</Badge>}
                        {error && <span className="mt-1 block max-w-64 text-xs text-destructive text-pretty">{error}</span>}
                      </TableCell>
                      <TableCell className="text-end">{f.number(r.round)}</TableCell>
                      <TableCell className="text-end">{money.format(r.cost_usd)}</TableCell>
                      <TableCell><time dateTime={r.updated_at} title={f.dateTime(r.updated_at)}>{f.relative(r.updated_at)}</time></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        ) : <p className="text-sm text-muted-foreground">{t("staff.preparing.noInvestigations")}</p>}
      </section>
    </div>
  )
}
