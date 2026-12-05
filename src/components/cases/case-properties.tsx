/*
 * The properties of a fact-check (the right rail, or the "Informations" tab on narrow panes), drawn like the properties
 * of a Linear issue: groups (Affirmation, Dates, Équipe), each row an icon and a short label, then the value on at most two
 * lines (the whole value in a tooltip). The verdict and its context are not repeated here: they are in
 * the line under the claim. Identifiers (full id, Discord thread) are in the actions menu of the toolbar.
 */
import * as React from "react"
import {
  CalendarCheckIcon, CalendarPlusIcon, CalendarRangeIcon, CircleDotIcon, GaugeIcon, LandmarkIcon, LanguagesIcon, MapPinIcon,
  PercentIcon, RepeatIcon, SignalIcon, TagIcon, TextQuoteIcon, UserIcon, UserPlusIcon, type LucideIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n/react"
import { jurisdictionName, languageName, valueLabel } from "@/lib/format"
import type { CaseDetails } from "./types"

function Row({ icon: Icon, label, title, children }: { icon: LucideIcon; label: string; title?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 py-1.5">
      <dt className="flex h-5 w-26 shrink-0 items-center gap-2 text-[13px] text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="line-clamp-2 min-w-0 flex-1 text-sm leading-5 wrap-anywhere" title={title}>{children}</dd>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean)
  if (!rows.length) return null
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <dl className="flex flex-col">{rows}</dl>
    </section>
  )
}

export function CaseProperties({ d, staff }: { d: CaseDetails; staff: boolean }) {
  const { t, f, locale } = useI18n()
  const status = d.status ?? (d.published_at ? "published" : null)
  const type = d.claim?.claim_type ?? d.claim_type
  const juris = d.claim?.jurisdictions?.length ? d.claim.jurisdictions : d.jurisdictions
  const jurisText = juris.map((c) => jurisdictionName(t, locale, c)).join(", ")
  const lang = d.claim_lang ?? d.content?.lang
  const start = d.claim?.period_start, end = d.claim?.period_end
  const period = start && end && start !== end ? t("cases.props.periodRange", { start: f.date(start), end: f.date(end) }) : f.date(start || end)
  const i = d.internal
  return (
    <div className="flex flex-col gap-6">
      <Group title={t("cases.props.groups.claim")}>
        {type && <Row key="type" icon={TagIcon} label={t("cases.props.claimType")}>{valueLabel(t, locale, "claimTypes", type)}</Row>}
        {d.claim?.subject && <Row key="subject" icon={TextQuoteIcon} label={t("cases.props.subject")} title={d.claim.subject}>{d.claim.subject}</Row>}
        {d.claim?.place && <Row key="place" icon={MapPinIcon} label={t("cases.props.place")} title={d.claim.place}>{d.claim.place}</Row>}
        {juris.length > 0 && <Row key="juris" icon={LandmarkIcon} label={t("cases.props.jurisdictions", { count: juris.length })} title={jurisText}>{jurisText}</Row>}
        {lang && <Row key="lang" icon={LanguagesIcon} label={t("cases.props.language")}>{languageName(locale, lang)}</Row>}
        {period && <Row key="period" icon={CalendarRangeIcon} label={t("cases.props.period")} title={period}>{period}</Row>}
        {d.posts_count > 0 && <Row key="posts" icon={RepeatIcon} label={t("cases.props.posts")} title={t("cases.props.postsHelp")}><span className="tabular-nums">{f.number(d.posts_count)}</span></Row>}
      </Group>
      <Group title={t("cases.props.groups.dates")}>
        <Row key="created" icon={CalendarPlusIcon} label={t("cases.props.created")} title={f.dateTime(d.created_at)}><time dateTime={d.created_at}>{f.date(d.created_at)}</time></Row>
        {d.published_at && <Row key="published" icon={CalendarCheckIcon} label={t("cases.props.published")} title={f.dateTime(d.published_at)}><time dateTime={d.published_at}>{f.date(d.published_at)}</time></Row>}
      </Group>
      {staff && (
        <Group title={t("cases.props.groups.team")}>
          {status && <Row key="status" icon={CircleDotIcon} label={t("cases.props.status")}><Badge variant="secondary">{valueLabel(t, locale, "caseStatus", status)}</Badge></Row>}
          {d.assigned_to && <Row key="assigned" icon={UserIcon} label={t("cases.props.assignedTo")} title={d.assigned_to}>{d.assigned_to}</Row>}
          {d.priority != null && <Row key="priority" icon={SignalIcon} label={t("cases.props.priority")}><span className="tabular-nums">{d.priority}</span></Row>}
          {i?.level && <Row key="level" icon={GaugeIcon} label={t("cases.props.level")}>{i.level}</Row>}
          {i?.confidence != null && <Row key="confidence" icon={PercentIcon} label={t("cases.props.confidence")}><span className="tabular-nums">{Math.round(i.confidence * 100)} %</span></Row>}
          {i?.opened_by && <Row key="opened" icon={UserPlusIcon} label={t("cases.props.openedBy")} title={i.opened_by}>{i.opened_by}</Row>}
        </Group>
      )}
    </div>
  )
}
