/* The contents of the detail tabs. Each one shows ONE subject; the overview fits a screen and links to the others. */
import * as React from "react"
import { ChevronRightIcon, TriangleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { useI18n } from "@/i18n/react"
import { jurisdictionName, valueLabel } from "@/lib/format"
import { PostEmbed } from "./post-embed"
import type { CaseDetails, CaseVerdictInfo } from "./types"

export type Jump = (tab: "sheet" | "sources" | "post" | "discussion" | "history") => void

const h2 = "text-base font-semibold"

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm">{children}</dd>
    </div>
  )
}

export function Overview({ d, info, sources, hasSheet, messages, onJump }: {
  d: CaseDetails; info: CaseVerdictInfo | null; sources: number; hasSheet: boolean; messages: number; onJump: Jump
}) {
  const { t, f, locale } = useI18n()
  const note = d.note
  const types = d.verdict?.context_types ?? []
  const type = d.claim?.claim_type ?? d.claim_type
  const juris = d.claim?.jurisdictions?.length ? d.claim.jurisdictions : d.jurisdictions
  const correction = info?.published?.correction_kind ? 1 : 0
  const links: { tab: Parameters<Jump>[0]; label: string; show: boolean }[] = [
    { tab: "sheet", label: t("cases.detail.sheetLink"), show: hasSheet },
    { tab: "sources", label: t("cases.detail.sourcesCount", { count: sources }), show: sources > 0 },
    { tab: "post", label: t("cases.detail.postLink"), show: !!(d.content?.url || d.url) },
    { tab: "discussion", label: t("cases.detail.messagesCount", { count: messages }), show: true },
    { tab: "history", label: correction ? t("cases.detail.correctionsCount", { count: correction }) : t("cases.detail.historyLink"), show: true },
  ]
  return (
    <div className="flex flex-col gap-6">
      {d.under_investigation && (
        <Alert><TriangleAlertIcon /><AlertTitle>{t("cases.detail.underInvestigationTitle")}</AlertTitle><AlertDescription>{t("cases.detail.underInvestigationBody")}</AlertDescription></Alert>
      )}
      {info?.under_investigation && (
        <Alert><TriangleAlertIcon /><AlertTitle>{t("cases.detail.reexamTitle")}</AlertTitle><AlertDescription>{t("cases.detail.reexamBody")}</AlertDescription></Alert>
      )}
      {note?.text ? (
        <section className="flex flex-col gap-2">
          <h2 className={h2}>{t("cases.detail.note")}</h2>
          <p className="text-[15px] leading-7 text-pretty">{note.text}</p>
          {note.machine_translated && <p className="text-xs text-muted-foreground">{t("cases.detail.machineTitle")}. {t("cases.detail.machineBody")}</p>}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">{d.verdict ? t("cases.detail.noteMissing") : t("cases.detail.noVerdict")}</p>
      )}
      {types.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("cases.detail.missing")}>
          {types.map((c) => <li key={c}><Badge variant="secondary" className="h-6 px-2.5 text-[13px] font-normal">{valueLabel(t, locale, "contextTypes", c)}</Badge></li>)}
        </ul>
      )}
      <Separator />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4" aria-label={t("cases.detail.facts")}>
        {type && <Fact label={t("cases.props.claimType")}>{valueLabel(t, locale, "claimTypes", type)}</Fact>}
        {juris.length > 0 && <Fact label={t("cases.props.jurisdictions", { count: juris.length })}>{juris.map((c) => jurisdictionName(t, locale, c)).join(", ")}</Fact>}
        {d.posts_count > 0 && <Fact label={t("cases.props.posts")}><span className="tabular-nums">{f.number(d.posts_count)}</span></Fact>}
        {(d.published_at || d.created_at) && <Fact label={d.published_at ? t("cases.props.published") : t("cases.props.created")}>{f.date(d.published_at ?? d.created_at)}</Fact>}
      </dl>
      <nav aria-label={t("cases.detail.facts")} className="-mx-2 flex flex-wrap gap-x-1 gap-y-1">
        {links.filter((l) => l.show).map((l) => (
          <Button key={l.tab} variant="ghost" size="sm" onClick={() => onJump(l.tab)}>{l.label}<ChevronRightIcon data-icon="inline-end" /></Button>
        ))}
      </nav>
    </div>
  )
}

export function SheetTab({ d }: { d: CaseDetails }) {
  const { t } = useI18n()
  const sheet = (d.note?.fact_sheet ?? "").trim().split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  if (sheet.length === 0) return <p className="text-sm text-muted-foreground">{t("cases.detail.noSheet")}</p>
  return (
    <div className="flex max-w-prose flex-col gap-4 text-[15px] leading-7">
      {sheet.map((p, i) => <p key={i} className="whitespace-pre-line text-pretty">{p}</p>)}
    </div>
  )
}

export function PostTab({ d }: { d: CaseDetails }) {
  const { t } = useI18n()
  const post = d.content
  return (
    <div className="flex flex-col gap-4">
      {d.posts_count > 1 && <p className="text-sm text-muted-foreground">{t("cases.detail.postsCount", { count: d.posts_count })}</p>}
      <PostEmbed key={d.short_id} url={post?.url ?? d.url} platform={post?.platform ?? d.platform} externalId={post?.external_id ?? d.external_id ?? d.x_post_id} />
    </div>
  )
}

export function PublicHistory({ d, info, staff }: { d: CaseDetails; info: CaseVerdictInfo | null; staff: boolean }) {
  const { t, f, locale } = useI18n()
  const correction = info?.published?.correction_kind ? info.published : null
  const timeline = d.timeline ?? []
  return (
    <div className="flex flex-col gap-6">
      {correction && (
        <Alert>
          <TriangleAlertIcon />
          <AlertTitle>{t("cases.detail.correctionTitle", { kind: valueLabel(t, locale, "correctionKinds", correction.correction_kind), date: f.date(correction.published_at) })}</AlertTitle>
          <AlertDescription>
            {correction.correction_reason}{" "}
            <a href="/corrections" className="font-medium text-primary underline-offset-4 hover:underline">{t("cases.detail.allCorrections")}</a>
          </AlertDescription>
        </Alert>
      )}
      <ol className="ml-1 flex flex-col gap-3 border-l pl-4 text-sm">
        {timeline.map((s, i) => (
          <li key={`${s.status}-${s.at}`} className="relative flex flex-col gap-0.5">
            <span aria-hidden="true" className={`absolute top-1.5 -left-5.25 size-2.5 rounded-full ring-4 ring-background ${i === timeline.length - 1 ? "bg-primary" : "bg-muted-foreground/40"}`} />
            <span className="flex items-baseline justify-between gap-3">
              <span>{valueLabel(t, locale, "caseStatus", s.status)}</span>
              <time className="text-[13px] text-muted-foreground tabular-nums" dateTime={s.at} suppressHydrationWarning>{f.dateTime(s.at)}</time>
            </span>
            {staff && (s.actor || s.reason) && (
              <span className="flex flex-wrap gap-x-3 text-[13px] text-muted-foreground">
                {s.actor && <span>{t("cases.detail.timelineBy", { actor: s.actor })}</span>}
                {s.reason && <span>{s.reason}</span>}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
