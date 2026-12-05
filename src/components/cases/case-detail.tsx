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
import { Overview, PostTab, PublicHistory, SheetTab } from "./case-tabs"
import { Sources } from "./sources"
import { cn } from "@/lib/utils"
import { Discussion } from "./discussion"
import type { CaseDetails } from "./types"
import { useCaseVerdict, type DetailState } from "./use-case-data"
import { useDiscussion } from "./use-discussion"

export type Tab = "overview" | "sheet" | "sources" | "post" | "discussion" | "history" | "instruction" | "info"
export const TABS: Tab[] = ["overview", "sheet", "sources", "post", "discussion", "history", "instruction", "info"]
/* The properties rail needs this much pane width: 52rem in the container queries below, 832 px for the observer. */
const REMEMBER_RAIL = 832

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
  const content = React.useRef<HTMLDivElement>(null)
  const pane = React.useRef<HTMLDivElement>(null)
  const [wide, setWide] = React.useState(false)

  /* the rail needs room (same threshold as the CSS below); without it, the properties are the "Informations" tab */
  React.useEffect(() => {
    const el = pane.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= REMEMBER_RAIL))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const verdict = d.verdict
  const veracity = verdict?.veracity ?? d.veracity
  const state = verdict?.state ?? d.verdict_state
  const need = verdict?.context_need ?? d.context_need
  const validated = verdict?.validated_at
  const claim = d.claim?.text ?? d.claim?.text_fr ?? d.title
  const old = state === "expired" || state === "superseded"
  const sources = (d.note?.links ?? []).map(safeUrl).filter((x): x is string => !!x)
  const hasSheet = !!(d.note?.fact_sheet ?? "").trim()
  const hasPost = !!(d.content?.url || d.url)
  const messages = discussion.thread?.messages.length ?? 0

  const available: Tab[] = ["overview", ...(hasSheet ? ["sheet" as const] : []), ...(sources.length ? ["sources" as const] : []),
    ...(hasPost ? ["post" as const] : []), "discussion", "history", ...(staff ? ["instruction" as const] : []), "info"]
  const current: Tab = !available.includes(tab) || (tab === "info" && wide) ? "overview" : tab

  React.useEffect(() => { content.current?.scrollTo({ top: 0 }) }, [current, d.short_id])
  const trigger = "flex-none px-1.5"

  return (
    <>
      <Toolbar {...p} />
      <div ref={pane} className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <Tabs value={current} onValueChange={(v) => onTab(v as Tab)} className="min-h-0 flex-1 gap-0">
            <div className="flex shrink-0 flex-col gap-3 px-4 pt-5 md:px-6 lg:px-8">
              <h1 className="line-clamp-3 text-lg leading-snug font-semibold tracking-tight text-balance lg:text-xl" title={claim ?? undefined}>
                {claim ? quote(locale, claim) : t("cases.list.untitled", { id: d.short_id })}
              </h1>
              {veracity ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-muted/60 px-3 py-2">
                  <VerdictBadge veracity={veracity} size="lg" />
                  {need && need !== "none" && <span className="text-sm font-medium">{valueLabel(t, locale, "contextNeed", need)}</span>}
                  {validated && <span className="text-sm text-muted-foreground">{t("cases.detail.validatedOn", { date: f.date(validated) })}</span>}
                </div>
              ) : null}
              {old && (
                <Alert className="py-2"><TriangleAlertIcon /><AlertTitle>{t(`cases.detail.${state}Title`)}</AlertTitle></Alert>
              )}
            </div>
            <TabsList variant="line" ref={(el) => el?.querySelector<HTMLElement>("[data-state=active]")?.scrollIntoView({ block: "nearest", inline: "nearest" })} className="mt-3 h-10 w-full shrink-0 justify-start gap-0.5 overflow-x-auto rounded-none border-b bg-background p-0 px-3 md:px-5 lg:px-7 [scrollbar-width:none]">
              <TabsTrigger value="overview" className={trigger}>{t("cases.detail.tabs.overview")}</TabsTrigger>
              {hasSheet && <TabsTrigger value="sheet" className={trigger}>{t("cases.detail.tabs.sheet")}</TabsTrigger>}
              {sources.length > 0 && <TabsTrigger value="sources" className={trigger}>{t("cases.detail.tabs.sources")}<span className="text-muted-foreground tabular-nums">{sources.length}</span></TabsTrigger>}
              {hasPost && <TabsTrigger value="post" className={trigger}>{t("cases.detail.tabs.post")}</TabsTrigger>}
              <TabsTrigger value="discussion" className={trigger}>{t("cases.detail.tabs.discussion")}{messages > 0 && <span className="text-muted-foreground tabular-nums">{messages}</span>}</TabsTrigger>
              <TabsTrigger value="history" className={trigger}>{t("cases.detail.tabs.history")}</TabsTrigger>
              {staff && <TabsTrigger value="instruction" className={trigger}>{t("cases.detail.tabs.instruction")}</TabsTrigger>}
              <TabsTrigger value="info" className={cn(trigger, "@[52rem]:hidden")}>{t("cases.detail.tabs.info")}</TabsTrigger>
            </TabsList>

            <div ref={content} className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
              <div className={cn("w-full px-4 py-6 md:px-6 lg:px-8", current === "instruction" ? "max-w-240" : "max-w-180")}>
                <TabsContent value="overview">
                  <Overview d={d} info={info} sources={sources.length} hasSheet={hasSheet} messages={messages} onJump={(x) => onTab(x)} />
                </TabsContent>
                <TabsContent value="sheet"><SheetTab d={d} /></TabsContent>
                <TabsContent value="sources"><Sources links={sources} /></TabsContent>
                <TabsContent value="post"><PostTab d={d} /></TabsContent>
                <TabsContent value="history" className="flex flex-col gap-8">
                  <PublicHistory d={d} info={info} staff={staff} />
                  {staff && <HistoryTab caseId={d.short_id} />}
                </TabsContent>
                {staff && <TabsContent value="instruction"><InstructionTab caseId={d.short_id} onChanged={onChanged} /></TabsContent>}
                <TabsContent value="info"><CaseProperties d={d} staff={staff} /></TabsContent>
              </div>
              <TabsContent value="discussion" className="flex min-h-0 w-full max-w-180 flex-1 flex-col px-4 pb-4 md:px-6 lg:px-8">
                <Discussion caseId={d.short_id} state={discussion} className="min-h-0 flex-1" />
              </TabsContent>
            </div>
          </Tabs>
        </div>
        <aside aria-label={t("cases.detail.properties")} className={"hidden w-72 shrink-0 overflow-y-auto overscroll-contain border-l px-4 py-5 @[52rem]:block"}>
          <CaseProperties d={d} staff={staff} />
        </aside>
      </div>
    </>
  )
}
