import * as React from "react"
import { Badge } from "@/components/ui/badge"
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

/* A titled group of rows; groups are separated by a hairline, like the properties of a Linear issue. */
function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean)
  if (!rows.length) return null
  return (
    <div className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
      {title && <h3 className="pb-1 text-xs font-medium text-muted-foreground">{title}</h3>}
      <dl className="flex flex-col">{rows}</dl>
    </div>
  )
}

/*
 * The properties of a fact-check (the right rail, or the "Informations" tab on narrow panes). The verdict and its
 * context are not repeated here: they are in the line under the claim. Identifiers (full id, Discord thread) are in
 * the actions menu of the toolbar.
 */
export function CaseProperties({ d, staff }: { d: CaseDetails; staff: boolean }) {
  const { t, f, locale } = useI18n()
  const status = d.status ?? (d.published_at ? "published" : null)
  const type = d.claim?.claim_type ?? d.claim_type
  const juris = d.claim?.jurisdictions?.length ? d.claim.jurisdictions : d.jurisdictions
  const lang = d.claim_lang ?? d.content?.lang
  const start = d.claim?.period_start, end = d.claim?.period_end
  const period = start && end && start !== end ? t("cases.props.periodRange", { start: f.date(start), end: f.date(end) }) : f.date(start || end)
  const i = d.internal
  return (
    <div className="flex flex-col divide-y">
      <Group title={t("cases.props.groups.claim")}>
        {type && <Row key="type" label={t("cases.props.claimType")}>{valueLabel(t, locale, "claimTypes", type)}</Row>}
        {d.claim?.subject && <Row key="subject" label={t("cases.props.subject")}>{d.claim.subject}</Row>}
        {d.claim?.place && <Row key="place" label={t("cases.props.place")}>{d.claim.place}</Row>}
        {juris.length > 0 && <Row key="juris" label={t("cases.props.jurisdictions", { count: juris.length })}>{juris.map((c) => jurisdictionName(t, locale, c)).join(", ")}</Row>}
        {lang && <Row key="lang" label={t("cases.props.language")}>{languageName(locale, lang)}</Row>}
        {period && <Row key="period" label={t("cases.props.period")}>{period}</Row>}
        {d.posts_count > 0 && <Row key="posts" label={t("cases.props.posts")}><span className="tabular-nums">{f.number(d.posts_count)}</span></Row>}
      </Group>
      <Group title={t("cases.props.groups.dates")}>
        <Row key="created" label={t("cases.props.created")}><time dateTime={d.created_at} title={f.dateTime(d.created_at)}>{f.date(d.created_at)}</time></Row>
        {d.published_at && <Row key="published" label={t("cases.props.published")}><time dateTime={d.published_at} title={f.dateTime(d.published_at)}>{f.date(d.published_at)}</time></Row>}
      </Group>
      {staff && (
        <Group title={t("cases.props.groups.team")}>
          {status && <Row key="status" label={t("cases.props.status")}><Badge variant="secondary">{valueLabel(t, locale, "caseStatus", status)}</Badge></Row>}
          {d.assigned_to && <Row key="assigned" label={t("cases.props.assignedTo")}>{d.assigned_to}</Row>}
          {d.priority != null && <Row key="priority" label={t("cases.props.priority")}><span className="tabular-nums">{d.priority}</span></Row>}
          {i?.level && <Row key="level" label={t("cases.props.level")}>{i.level}</Row>}
          {i?.confidence != null && <Row key="confidence" label={t("cases.props.confidence")}><span className="tabular-nums">{Math.round(i.confidence * 100)} %</span></Row>}
          {i?.opened_by && <Row key="opened" label={t("cases.props.openedBy")}>{i.opened_by}</Row>}
        </Group>
      )}
    </div>
  )
}
