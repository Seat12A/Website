import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { Progress } from "@/components/ui/progress"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { hasKey } from "@/i18n/index"
import { SectionError, SectionSkeleton, useLoad } from "@/components/settings/shared"

interface Quota { quota: string; limit: number; used: number; remaining: number; resets_at: string }

/* What the account may still do today (GET /v1/me/quotas). Counters reset at UTC midnight (docs/tower/quotas.md). */
export function QuotasSettings() {
  const { t, f, locale } = useI18n()
  const state = useLoad(async () => (await call<{ items: Quota[] }>("GET", "/v1/me/quotas")).items)
  if (state.loading) return <SectionSkeleton />
  if (!state.data) return <SectionError message={state.error ?? ""} onRetry={state.reload} />
  return (
    <FieldSet>
      <FieldLegend>{t("settings.quotas.title")}</FieldLegend>
      <FieldDescription>{t("settings.quotas.description")}</FieldDescription>
      {state.data.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>{t("settings.quotas.emptyTitle")}</EmptyTitle><EmptyDescription>{t("settings.quotas.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <div className="flex flex-col gap-5">
          {state.data.map((q) => {
            const off = q.limit <= 0
            const label = hasKey(locale, `settings.quotas.names.${q.quota}`) ? t(`settings.quotas.names.${q.quota}`) : q.quota
            return (
              <div key={q.quota} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {q.limit < 0 ? t("settings.quotas.unlimited") : off ? t("settings.quotas.off") : t("settings.quotas.used", { used: q.used, limit: q.limit })}
                  </span>
                </div>
                {!off && <Progress value={Math.min(100, (q.used / q.limit) * 100)} aria-label={label} className="h-2" />}
                {!off && <p className="text-xs text-muted-foreground">{t("settings.quotas.resets", { when: f.relative(q.resets_at) })}</p>}
              </div>
            )
          })}
        </div>
      )}
      <FieldDescription>{t("settings.quotas.note")}</FieldDescription>
    </FieldSet>
  )
}
