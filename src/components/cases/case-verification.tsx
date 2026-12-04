/* The "Vérification" tab: note, notice, detailed sheet, sources, the post, corrections and the timeline. */
import * as React from "react"
import { ChevronRightIcon, LanguagesIcon, TriangleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useI18n } from "@/i18n/react"
import { safeUrl, valueLabel } from "@/lib/format"
import { PostEmbed } from "./post-embed"
import { Sources } from "./sources"
import type { CaseDetails, CaseVerdictInfo } from "./types"

const h2 = "text-base font-semibold"

export function CaseVerification({ d, info, staff }: { d: CaseDetails; info: CaseVerdictInfo | null; staff: boolean }) {
  const { t, f, locale } = useI18n()
  const note = d.note
  const sources = (note?.links ?? []).map(safeUrl).filter((x): x is string => !!x)
  const sheet = (note?.fact_sheet ?? "").trim().split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  const types = d.verdict?.context_types ?? []
  const post = d.content
  const correction = info?.published?.correction_kind ? info.published : null
  const timeline = d.timeline ?? []
  return (
    <div className="flex flex-col gap-8">
      {note?.text ? (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.note")}</h2>
          <p className="text-[15px] leading-7 text-pretty">{note.text}</p>
          {note.machine_translated && (
            <Alert><LanguagesIcon /><AlertTitle>{t("cases.detail.machineTitle")}</AlertTitle><AlertDescription>{t("cases.detail.machineBody")}</AlertDescription></Alert>
          )}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">{d.verdict ? t("cases.detail.noteMissing") : t("cases.detail.noVerdict")}</p>
      )}

      {types.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.missing")}</h2>
          <ul className="flex flex-wrap gap-2">
            {types.map((c) => <li key={c}><Badge variant="secondary" className="h-6 px-2.5 text-[13px] font-normal">{valueLabel(t, locale, "contextTypes", c)}</Badge></li>)}
          </ul>
        </section>
      )}

      {sheet.length > 0 && (
        <Collapsible className="group/sheet flex flex-col gap-3">
          <CollapsibleTrigger className="flex w-fit items-center gap-1.5 rounded-md text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            <ChevronRightIcon className="size-4 transition-transform group-data-[state=open]/sheet:rotate-90" />
            {t("cases.detail.sheet")}
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-3 pl-5.5 text-[15px] leading-7">
            {sheet.map((p, i) => <p key={i} className="whitespace-pre-line text-pretty">{p}</p>)}
          </CollapsibleContent>
        </Collapsible>
      )}

      {sources.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.sources")} <span className="font-normal text-muted-foreground tabular-nums">{sources.length}</span></h2>
          <Sources links={sources} />
        </section>
      )}

      {(post?.url || d.url) && (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.post")}</h2>
          {d.posts_count > 1 && <p className="text-sm text-muted-foreground">{t("cases.detail.postsCount", { count: d.posts_count })}</p>}
          <PostEmbed key={d.short_id} url={post?.url ?? d.url} platform={post?.platform ?? d.platform} externalId={post?.external_id ?? d.external_id ?? d.x_post_id} />
        </section>
      )}

      {correction && (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.corrections")}</h2>
          <Alert>
            <TriangleAlertIcon />
            <AlertTitle>{t("cases.detail.correctionTitle", { kind: valueLabel(t, locale, "correctionKinds", correction.correction_kind), date: f.date(correction.published_at) })}</AlertTitle>
            <AlertDescription>
              {correction.correction_reason}{" "}
              <a href="/corrections" className="font-medium text-primary underline-offset-4 hover:underline">{t("cases.detail.allCorrections")}</a>
            </AlertDescription>
          </Alert>
        </section>
      )}

      {timeline.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={h2}>{t("cases.detail.timeline")}</h2>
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
        </section>
      )}
    </div>
  )
}
