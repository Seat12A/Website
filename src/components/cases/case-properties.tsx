/* The properties of a fact-check as label / value rows (the right rail, or a block above the text on small panes). */
import * as React from "react"
import { CopyIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { hasKey } from "@/i18n/index"
import { useI18n } from "@/i18n/react"
import { jurisdictionName, languageName, valueLabel } from "@/lib/format"
import type { CaseDetails } from "./types"

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-8 items-start gap-3 py-1">
      <dt className="w-28 shrink-0 pt-0.5 text-[13px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 text-sm wrap-anywhere">{children}</dd>
    </div>
  )
}

/* A long identifier: one line, cut with an ellipsis, with a button that copies the whole value. */
function CopyValue({ value }: { value: string }) {
  const { t } = useI18n()
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="min-w-0 truncate font-mono text-xs" title={value}>{value}</span>
      <Button variant="ghost" size="icon-xs" aria-label={t("cases.props.copy")}
        onClick={() => navigator.clipboard.writeText(value).then(() => toast.success(t("common.copied")), () => {})}><CopyIcon /></Button>
    </span>
  )
}

export function CaseProperties({ d, staff }: { d: CaseDetails; staff: boolean }) {
  const { t, f, locale } = useI18n()
  const verdict = d.verdict
  const veracity = verdict?.veracity ?? d.veracity
  const state = verdict?.state ?? d.verdict_state
  const status = d.status ?? (d.published_at ? "published" : null)
  const need = verdict?.context_need ?? d.context_need
  const type = d.claim?.claim_type ?? d.claim_type
  const juris = d.claim?.jurisdictions?.length ? d.claim.jurisdictions : d.jurisdictions
  const lang = d.claim_lang ?? d.content?.lang
  const start = d.claim?.period_start, end = d.claim?.period_end
  const period = start && end && start !== end ? t("cases.props.periodRange", { start: f.date(start), end: f.date(end) }) : f.date(start || end)
  const i = d.internal
  return (
    <dl className="flex flex-col">
      {status && <Row label={t("cases.props.status")}><Badge variant="secondary">{valueLabel(t, locale, "caseStatus", status)}</Badge></Row>}
      {veracity && (
        <Row label={t("cases.props.verdict")}>
          <span className="flex flex-wrap items-center gap-2">
            <VerdictBadge veracity={veracity} />
            {state && state !== "current" && <Badge variant="outline" className="font-normal text-muted-foreground">{valueLabel(t, locale, "verdictState", state)}</Badge>}
          </span>
        </Row>
      )}
      {need && <Row label={t("cases.props.context")}>{valueLabel(t, locale, "contextNeed", need)}</Row>}
      {type && <Row label={t("cases.props.claimType")}>{valueLabel(t, locale, "claimTypes", type)}</Row>}
      {d.claim?.subject && <Row label={t("cases.props.subject")}>{d.claim.subject}</Row>}
      {d.claim?.place && <Row label={t("cases.props.place")}>{d.claim.place}</Row>}
      {juris.length > 0 && <Row label={t("cases.props.jurisdictions", { count: juris.length })}>{juris.map((c) => jurisdictionName(t, locale, c)).join(", ")}</Row>}
      {lang && <Row label={t("cases.props.language")}>{languageName(locale, lang)}</Row>}
      {period && <Row label={t("cases.props.period")}>{period}</Row>}
      {d.posts_count > 0 && <Row label={t("cases.props.posts")}><span className="tabular-nums">{f.number(d.posts_count)}</span></Row>}
      <Row label={t("cases.props.created")}><time dateTime={d.created_at} title={f.dateTime(d.created_at)}>{f.date(d.created_at)}</time></Row>
      {d.published_at && <Row label={t("cases.props.published")}><time dateTime={d.published_at} title={f.dateTime(d.published_at)}>{f.date(d.published_at)}</time></Row>}
      {staff && (
        <>
          {d.priority != null && <Row label={t("cases.props.priority")}><span className="tabular-nums">{d.priority}</span></Row>}
          {d.assigned_to && <Row label={t("cases.props.assignedTo")}>{d.assigned_to}</Row>}
          {i?.opened_by && <Row label={t("cases.props.openedBy")}>{i.opened_by}</Row>}
          {i?.confidence != null && <Row label={t("cases.props.confidence")}><span className="tabular-nums">{Math.round(i.confidence * 100)} %</span></Row>}
          {i?.level && <Row label={t("cases.props.level")}>{i.level}</Row>}
          {i?.verdict_status && <Row label={t("cases.props.verdictStatus")}>{valueLabel(t, locale, hasKey(locale, `values.verdictState.${i.verdict_status}`) ? "verdictState" : "caseStatus", i.verdict_status)}</Row>}
          {i && <Row label={t("cases.props.version")}><span className="tabular-nums">{i.version}</span></Row>}
          {i?.discord_thread_id && <Row label={t("cases.props.discord")}><CopyValue value={i.discord_thread_id} /></Row>}
        </>
      )}
    </dl>
  )
}
