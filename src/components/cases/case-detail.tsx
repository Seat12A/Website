/*
 * The right pane: a toolbar (id, state, previous / next, actions), then the fact-check in two columns (text and
 * properties rail) when the pane is wide, one column otherwise. Tabs: Vérification, Discussion and, for the team,
 * Instruction and Historique (components of src/components/cases/staff).
 */
import * as React from "react"
import {
  ArrowLeftIcon, ChevronDownIcon, ChevronUpIcon, ClipboardListIcon, ExternalLinkIcon, HandIcon, LinkIcon, SearchXIcon, TriangleAlertIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useSession } from "@/components/app/session"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { CaseStaffActions } from "@/components/cases/staff/case-actions"
import { HistoryTab } from "@/components/cases/staff/history-tab"
import { InstructionTab } from "@/components/cases/staff/instruction-tab"
import { useI18n } from "@/i18n/react"
import { errorMessage } from "@/lib/errors"
import { quote, safeUrl, valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { CaseProperties } from "./case-properties"
import { CaseVerification } from "./case-verification"
import { Discussion } from "./discussion"
import type { CaseDetails } from "./types"
import { useCaseVerdict, type DetailState } from "./use-case-data"
import { useDiscussion } from "./use-discussion"

export type Tab = "verification" | "discussion" | "instruction" | "history"
export const TABS: Tab[] = ["verification", "discussion", "instruction", "history"]

interface Props {
  id: string | null
  state: DetailState | null
  tab: Tab
  onTab: (t: Tab) => void
  prev: string | null
  next: string | null
  onSelect: (id: string) => void
  onBack: () => void
  onChanged: () => void
  onRequest: () => void
  onRetry: () => void
}

export function CaseDetailPane(p: Props) {
  const { t } = useI18n()
  const { id, state } = p
  if (!id || !state) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon"><ClipboardListIcon /></EmptyMedia>
          <EmptyTitle>{t("cases.detail.emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("cases.detail.emptyDescription")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent><Button onClick={p.onRequest}>{t("nav.request")}</Button></EmptyContent>
      </Empty>
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col @container">
      {state.data ? <Loaded {...p} d={state.data} /> : (
        <>
          <Toolbar {...p} d={null} />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {state.status === "loading" ? <DetailSkeleton /> : state.status === "missing" ? (
              <Empty className="h-full">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><SearchXIcon /></EmptyMedia>
                  <EmptyTitle>{t("cases.detail.notFoundTitle")}</EmptyTitle>
                  <EmptyDescription>{t("cases.detail.notFoundDescription")}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="mx-auto max-w-xl p-6">
                <Alert variant="destructive">
                  <TriangleAlertIcon />
                  <AlertTitle>{t("cases.detail.failedTitle")}</AlertTitle>
                  <AlertDescription className="flex flex-col items-start gap-3">
                    {t("cases.detail.failedDescription")}
                    <Button variant="outline" size="sm" onClick={p.onRetry}>{t("common.retry")}</Button>
                  </AlertDescription>
                </Alert>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="mx-auto flex max-w-180 flex-col gap-6 p-6 lg:p-8" aria-busy="true">
      <Skeleton className="h-8 w-4/5" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}

/* ---------- toolbar ---------- */

function Toolbar({ d, id, prev, next, onSelect, onBack, onChanged, onRetry: _r }: Props & { d: CaseDetails | null }) {
  const { t, locale, f } = useI18n()
  const { has, can } = useSession()
  const [busy, setBusy] = React.useState(false)
  const shortId = d?.short_id ?? id ?? ""
  const post = safeUrl(d?.content?.url ?? d?.url)
  const status = d?.status
  const meToo = d && can("cases:create") && (status === "requested" || status === "investigating")

  const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error(t("common.errors.generic", { code: "clipboard" })))
  async function requestToo() {
    if (!d) return
    setBusy(true)
    try { await call("POST", `/v1/cases/${encodeURIComponent(d.short_id)}/requests`); toast.success(t("cases.detail.meTooDone")); onChanged() }
    catch (e) { toast.error(errorMessage(e, t, locale, f)) } finally { setBusy(false) }
  }
  const nav = (label: string, key: string, target: string | null, icon: React.ReactNode) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" disabled={!target} aria-label={label} aria-keyshortcuts={key.toLowerCase()} onClick={() => target && onSelect(target)}>{icon}</Button>
      </TooltipTrigger>
      <TooltipContent>{label} <Kbd>{key}</Kbd></TooltipContent>
    </Tooltip>
  )
  return (
    <div className="flex h-14 shrink-0 items-center gap-1.5 border-b px-3">
      <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label={t("cases.detail.back")} onClick={onBack}><ArrowLeftIcon /></Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" className="font-mono text-[13px]" onClick={() => copy(shortId, t("cases.detail.idCopied"))}>{shortId}</Button>
        </TooltipTrigger>
        <TooltipContent>{t("cases.detail.copyId")}</TooltipContent>
      </Tooltip>
      {d && (d.veracity ? <VerdictBadge veracity={d.veracity} className="max-sm:hidden" /> : status ? <Badge variant="secondary">{valueLabel(t, locale, "caseStatus", status)}</Badge> : null)}
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
      {nav(t("cases.detail.prev"), "K", prev, <ChevronUpIcon />)}
      {nav(t("cases.detail.next"), "J", next, <ChevronDownIcon />)}
      <div className="ml-auto flex items-center gap-1.5">
        {d && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t("common.copyLink")}
                  onClick={() => copy(`${location.origin}/fact-checks/${d.short_id}`, t("cases.detail.linkCopied"))}><LinkIcon /></Button>
              </TooltipTrigger>
              <TooltipContent>{t("common.copyLink")}</TooltipContent>
            </Tooltip>
            {post && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon-sm" asChild>
                    <a href={post} target="_blank" rel="noopener noreferrer" aria-label={t("cases.detail.openPost", { platform: d.platform ? t(`values.platforms.${d.platform}`) : t("cases.detail.platformFallback") })}><ExternalLinkIcon /></a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t("cases.detail.openPost", { platform: d.platform ? t(`values.platforms.${d.platform}`) : t("cases.detail.platformFallback") })}</TooltipContent>
              </Tooltip>
            )}
            {meToo && (
              <Button variant="outline" size="sm" disabled={busy} onClick={requestToo}>
                {busy ? <Spinner data-icon="inline-start" /> : <HandIcon data-icon="inline-start" />}{t("cases.detail.meToo")}
              </Button>
            )}
            {has("cases:read") && <CaseStaffActions caseId={d.short_id} onChanged={onChanged} />}
          </>
        )}
      </div>
    </div>
  )
}

/* ---------- body ---------- */

function Loaded(p: Props & { d: CaseDetails }) {
  const { d, tab, onTab, onChanged } = p
  const { t, f, locale } = useI18n()
  const { has, status: sessionStatus, me } = useSession()
  const staff = has("cases:read")
  const info = useCaseVerdict(d.short_id)
  const discussion = useDiscussion(d.short_id, `${sessionStatus}:${me?.id ?? ""}`)
  const scroller = React.useRef<HTMLDivElement>(null)
  const head = React.useRef<HTMLDivElement>(null)
  const current: Tab = (tab === "instruction" || tab === "history") && !staff ? "verification" : tab

  const verdict = d.verdict
  const veracity = verdict?.veracity ?? d.veracity
  const state = verdict?.state ?? d.verdict_state
  const need = verdict?.context_need ?? d.context_need
  const validated = verdict?.validated_at
  const claim = d.claim?.text ?? d.claim?.text_fr ?? d.title
  const old = state === "expired" || state === "superseded"
  const types = verdict?.context_types ?? []
  const count = discussion.thread?.messages.length ?? 0

  /* a new fact-check starts at the top; the discussion brings its box to the top of the pane, like a chat */
  React.useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [d.short_id])
  const change = (v: string) => {
    onTab(v as Tab)
    if (v === "discussion") requestAnimationFrame(() => scroller.current?.scrollTo({ top: head.current?.offsetHeight ?? 0 }))
  }

  const tabs = (
    <TabsList variant="line" className="h-10 w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-background p-0">
      <TabsTrigger value="verification" className="flex-none px-3">{t("cases.detail.tabs.verification")}</TabsTrigger>
      <TabsTrigger value="discussion" className="flex-none px-3">{t("cases.detail.tabs.discussion")}{count > 0 && <Badge variant="secondary" className="tabular-nums">{count}</Badge>}</TabsTrigger>
      {staff && <TabsTrigger value="instruction" className="flex-none px-3">{t("cases.detail.tabs.instruction")}</TabsTrigger>}
      {staff && <TabsTrigger value="history" className="flex-none px-3">{t("cases.detail.tabs.history")}</TabsTrigger>}
    </TabsList>
  )

  return (
    <>
      <Toolbar {...p} />
      <div className="flex min-h-0 flex-1">
        <div ref={scroller} className="min-w-0 flex-1 overflow-y-auto overscroll-contain">
          <Tabs value={current} onValueChange={change} className="gap-0">
            <div ref={head} className="mx-auto flex w-full max-w-180 flex-col gap-5 px-4 pt-6 pb-6 md:px-6 @3xl:px-8">
              <h1 className="text-xl leading-snug font-semibold tracking-tight text-balance lg:text-2xl">{claim ? quote(locale, claim) : t("cases.list.untitled", { id: d.short_id })}</h1>

              {(veracity || d.under_investigation) && (
                <div className="flex flex-col gap-4 rounded-xl bg-muted/60 px-4 py-4">
                  {veracity ? (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                      <VerdictBadge veracity={veracity} size="lg" />
                      {need && need !== "none" && <span className="text-sm font-medium">{valueLabel(t, locale, "contextNeed", need)}</span>}
                      {validated && <span className="text-sm text-muted-foreground">{t("cases.detail.validatedOn", { date: f.date(validated) })}</span>}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("cases.detail.underInvestigationBody")}</p>
                  )}
                  {types.length > 0 && (
                    <ul className="flex flex-wrap gap-2" aria-label={t("cases.detail.missing")}>
                      {types.map((c) => <li key={c}><Badge variant="outline" className="h-6 bg-background px-2.5 text-[13px] font-normal">{valueLabel(t, locale, "contextTypes", c)}</Badge></li>)}
                    </ul>
                  )}
                </div>
              )}

              {old && (
                <Alert>
                  <TriangleAlertIcon />
                  <AlertTitle>{t(`cases.detail.${state}Title`)}</AlertTitle>
                  <AlertDescription>{t(`cases.detail.${state}Body`)}</AlertDescription>
                </Alert>
              )}
              {d.under_investigation && veracity && (
                <Alert><TriangleAlertIcon /><AlertTitle>{t("cases.detail.underInvestigationTitle")}</AlertTitle><AlertDescription>{t("cases.detail.underInvestigationBody")}</AlertDescription></Alert>
              )}
              {info?.under_investigation && (
                <Alert><TriangleAlertIcon /><AlertTitle>{t("cases.detail.reexamTitle")}</AlertTitle><AlertDescription>{t("cases.detail.reexamBody")}</AlertDescription></Alert>
              )}

              <div className="rounded-xl border px-4 py-2 @3xl:hidden"><CaseProperties d={d} staff={staff} /></div>
            </div>

            <div className="sticky top-0 z-10 bg-background"><div className="mx-auto w-full max-w-180 px-4 md:px-6 @3xl:px-8">{tabs}</div></div>

            <div className="mx-auto w-full max-w-180 px-4 py-6 md:px-6 @3xl:px-8">
              <TabsContent value="verification"><CaseVerification d={d} info={info} staff={staff} /></TabsContent>
              <TabsContent value="discussion">
                <Discussion caseId={d.short_id} state={discussion} className="h-[calc(100dvh-12.75rem)] min-h-96" />
              </TabsContent>
              {staff && <TabsContent value="instruction"><InstructionTab caseId={d.short_id} onChanged={onChanged} /></TabsContent>}
              {staff && <TabsContent value="history"><HistoryTab caseId={d.short_id} /></TabsContent>}
            </div>
          </Tabs>
        </div>
        <aside aria-label={t("cases.detail.properties")} className="hidden w-72 shrink-0 overflow-y-auto overscroll-contain border-l px-4 py-5 @3xl:block">
          <CaseProperties d={d} staff={staff} />
        </aside>
      </div>
    </>
  )
}
