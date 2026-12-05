/* The contents of the public detail tabs. Each one shows ONE subject; the overview fits a screen. */
import { TriangleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { cn } from "@/lib/utils"
import { PostEmbed } from "./post-embed"
import { Sources } from "./sources"
import type { CaseDetails, CaseVerdictInfo } from "./types"

const h2 = "text-base font-semibold"

/* Aperçu: what a visitor came for, in reading order: the warnings, the note, what the post is missing, the sources. */
export function Overview({ d, info, sources, old }: { d: CaseDetails; info: CaseVerdictInfo | null; sources: string[]; old: string | null }) {
  const { t, locale } = useI18n()
  const note = d.note
  const types = d.verdict?.context_types ?? []
  return (
    <div className="flex flex-col gap-8">
      {(d.under_investigation || info?.under_investigation || old) && (
        <div className="flex flex-col gap-3">
          {d.under_investigation && (
            <Alert><TriangleAlertIcon /><AlertTitle>{t("cases.detail.underInvestigationTitle")}</AlertTitle><AlertDescription>{t("cases.detail.underInvestigationBody")}</AlertDescription></Alert>
          )}
          {info?.under_investigation && (
            <Alert><TriangleAlertIcon /><AlertTitle>{t("cases.detail.reexamTitle")}</AlertTitle><AlertDescription>{t("cases.detail.reexamBody")}</AlertDescription></Alert>
          )}
          {old && (
            <Alert><TriangleAlertIcon /><AlertTitle>{t(`cases.detail.${old}Title`)}</AlertTitle><AlertDescription>{t(`cases.detail.${old}Body`)}</AlertDescription></Alert>
          )}
        </div>
      )}
      {note?.text ? (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.note")}</h2>
          <p className="max-w-prose text-[15px] leading-7 text-pretty">{note.text}</p>
          {note.machine_translated && <p className="text-xs text-muted-foreground">{t("cases.detail.machineTitle")}. {t("cases.detail.machineBody")}</p>}
          {types.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-1" aria-label={t("cases.detail.missing")}>
              {types.map((c) => <li key={c}><Badge variant="secondary" className="h-6 px-2.5 text-[13px] font-normal">{valueLabel(t, locale, "contextTypes", c)}</Badge></li>)}
            </ul>
          )}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">{d.verdict ? t("cases.detail.noteMissing") : t("cases.detail.noVerdict")}</p>
      )}
      {sources.length > 0 && (
        <section className="flex flex-col gap-1">
          <h2 className={h2}>{t("cases.detail.sources")}<span className="ms-2 font-normal text-muted-foreground tabular-nums">{sources.length}</span></h2>
          <Sources links={sources} />
        </section>
      )}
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

/** The public notice of a correction of the published verdict, linking to the corrections log. */
export function Correction({ info }: { info: CaseVerdictInfo | null }) {
  const { t, f, locale } = useI18n()
  const correction = info?.published?.correction_kind ? info.published : null
  if (!correction) return null
  return (
    <Alert>
      <TriangleAlertIcon />
      <AlertTitle>{t("cases.detail.correctionTitle", { kind: valueLabel(t, locale, "correctionKinds", correction.correction_kind), date: f.date(correction.published_at) })}</AlertTitle>
      <AlertDescription>
        {correction.correction_reason}{" "}
        <a href="/corrections" className="font-medium text-primary underline-offset-4 hover:underline">{t("cases.detail.allCorrections")}</a>
      </AlertDescription>
    </Alert>
  )
}

/* The public timeline (the team sees its own journal instead, staff/history-tab.tsx). */
export function PublicHistory({ d, info }: { d: CaseDetails; info: CaseVerdictInfo | null }) {
  const { t, f, locale } = useI18n()
  const timeline = d.timeline ?? []
  return (
    <div className="flex flex-col gap-6">
      <Correction info={info} />
      <ol className="ml-1 flex flex-col gap-3 border-l pl-4 text-sm">
        {timeline.map((s, i) => (
          <li key={`${s.status}-${s.at}`} className="relative flex flex-col gap-0.5">
            <span aria-hidden="true" className={cn("absolute top-1.5 -left-5.25 size-2.5 rounded-full ring-4 ring-background", i === timeline.length - 1 ? "bg-primary" : "bg-muted-foreground/40")} />
            <span className="flex items-baseline justify-between gap-3">
              <span>{valueLabel(t, locale, "caseStatus", s.status)}</span>
              <time className="text-[13px] text-muted-foreground tabular-nums" dateTime={s.at} suppressHydrationWarning>{f.dateTime(s.at)}</time>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
