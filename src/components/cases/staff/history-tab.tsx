/* The "Historique" tab: GET /v1/cases/{id}/history as a vertical timeline, newest first. */
import { ArrowRightIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { ListSkeleton, LoadError, useLoad } from "./shared"

/* `kind` is documented in docs/tower/cases.md but absent from the CaseEventOut schema: used when present. */
interface CaseEvent { from_status: string | null; to_status: string; actor: string; reason: string | null; created_at: string; kind?: string }

export function HistoryTab({ caseId }: { caseId: string }) {
  const { t, f, locale } = useI18n()
  const history = useLoad(() => call<CaseEvent[]>("GET", `/v1/cases/${caseId}/history`), [caseId])
  if (!history.data) return history.error ? <LoadError error={history.error} onRetry={history.reload} /> : <ListSkeleton rows={4} />
  const events = [...history.data].sort((a, b) => b.created_at.localeCompare(a.created_at))
  if (!events.length) {
    return <Empty><EmptyHeader><EmptyTitle>{t("staff.history.emptyTitle")}</EmptyTitle><EmptyDescription>{t("staff.history.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
  }
  const status = (s: string) => <Badge variant="outline">{valueLabel(t, locale, "caseStatus", s)}</Badge>
  return (
    <div className="flex flex-col gap-4">
      {history.error ? <LoadError error={history.error} onRetry={history.reload} /> : null}
      <ol className="flex flex-col">
        {events.map((e, i) => {
          const moved = e.from_status !== null && e.from_status !== e.to_status
          return (
            <li key={`${e.created_at}-${i}`} className="relative flex gap-3 pb-6 last:pb-0">
              {i < events.length - 1 && <span aria-hidden="true" className="absolute start-[3.5px] top-4 bottom-0 w-px bg-border" />}
              <span aria-hidden="true" className="relative mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {moved ? <>{status(e.from_status!)}<ArrowRightIcon className="size-3.5 text-muted-foreground" aria-label={t("staff.history.to")} />{status(e.to_status)}</>
                    : e.from_status === null ? <>{t("staff.history.created")}{status(e.to_status)}</>
                    : <>{e.kind && hasKey(locale, `staff.history.kinds.${e.kind}`) ? t(`staff.history.kinds.${e.kind}`) : t("staff.history.activity")}{status(e.to_status)}</>}
                </div>
                <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{e.actor}</span>
                  <time dateTime={e.created_at}>{f.dateTime(e.created_at)}</time>
                </p>
                {e.reason && <p className="text-sm text-pretty">{e.reason}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
