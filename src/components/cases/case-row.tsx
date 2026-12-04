/* One row of the list: the claim, then its state (verdict or status), date, jurisdiction and type. Memoized: only the
   rows whose data or selection changed render again. */
import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { VerdictDot } from "@/components/cases/verdict-badge"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { CaseSummary } from "./types"

interface RowProps {
  item: CaseSummary
  selected: boolean
  href: string
  staff: boolean
  onOpen: (id: string, e: React.MouseEvent) => void
  onHover: (id: string) => void
}

function Row({ item: c, selected, href, staff, onOpen, onHover }: RowProps) {
  const { t, f, locale } = useI18n()
  const date = c.published_at ?? c.created_at
  const old = c.verdict_state === "expired" || c.verdict_state === "superseded"
  const jurisdiction = c.jurisdictions[0]
  return (
    <li>
      <a
        href={href}
        id={`case-${c.short_id}`}
        aria-current={selected ? "true" : undefined}
        onClick={(e) => onOpen(c.short_id, e)}
        onPointerEnter={() => onHover(c.short_id)}
        onFocus={() => onHover(c.short_id)}
        className={cn(
          "flex flex-col gap-1 border-b px-4 py-3 outline-none hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=true]:bg-accent",
        )}
      >
        <span className="line-clamp-2 text-sm leading-5 font-medium text-pretty">{c.title || t("cases.list.untitled", { id: c.short_id })}</span>
        <span className="flex min-w-0 items-center gap-x-2 text-xs text-muted-foreground">
          {c.veracity ? (
            <span data-veracity={c.veracity} className="flex shrink-0 items-center gap-1.5 text-(--v)">
              <VerdictDot veracity={c.veracity} />
              {valueLabel(t, locale, "veracity", c.veracity)}
            </span>
          ) : staff && c.status ? (
            <Badge variant="secondary" className="shrink-0">{valueLabel(t, locale, "caseStatus", c.status)}</Badge>
          ) : null}
          {old && <Badge variant="outline" className="shrink-0 font-normal text-muted-foreground">{valueLabel(t, locale, "verdictState", c.verdict_state)}</Badge>}
          <time dateTime={date} title={f.dateTime(date)} suppressHydrationWarning className="shrink-0 tabular-nums">{f.relative(date)}</time>
          {jurisdiction && <span className="shrink-0">{jurisdiction}</span>}
          {c.claim_type && <span className="min-w-0 truncate">{valueLabel(t, locale, "claimTypes", c.claim_type)}</span>}
        </span>
      </a>
    </li>
  )
}

export const CaseRow = React.memo(Row)

export function CaseRowSkeleton() {
  return (
    <li className="flex flex-col gap-2 border-b px-4 py-3" aria-hidden="true">
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-3 w-2/5" />
    </li>
  )
}
