/* /exploitation/usage: free allowance per provider and spend per scope (GET /v1/llm/usage, usage:read). */
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { LoadError, PageGate, PageSkeleton } from "@/components/admin/guard"
import type { LlmUsage } from "@/components/admin/types"
import { useLoad } from "@/components/admin/use-load"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useI18n } from "@/i18n/react"
import { LOCALE_TAGS } from "@/i18n/config"
import { call } from "@/lib/tower-browser"

export function UsagePage(props: PageProps) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="usage" breadcrumb={[{ key: "nav.usage" }]}>
      <Usage />
    </AppShell>
  )
}

function Usage() {
  const { t } = useI18n()
  return (
    <PageBody wide>
      <PageHeader title={t("admin.usage.title")} description={t("admin.usage.description")} />
      <PageGate permission="usage:read"><UsageView /></PageGate>
    </PageBody>
  )
}

const pct = (used: number, cap: number) => (cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0)

function UsageView() {
  const { t, f, locale } = useI18n()
  const usage = useLoad(() => call<LlmUsage>("GET", "/v1/llm/usage"), [])
  if (usage.error) return <LoadError error={usage.error} onRetry={usage.reload} />
  if (!usage.data) return <PageSkeleton />
  const u = usage.data
  const fmt = (max: number) => new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: max })
  const [coarse, fine] = [fmt(2), fmt(4)]
  const usd = (micros: number) => (micros >= 1_000_000 || micros === 0 ? coarse : fine).format(micros / 1_000_000)
  const tokens = (n: number) => t("admin.usage.tokens", { count: n })

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: t("admin.usage.period"), value: t("admin.usage.periodRange", { start: f.date(u.period_start), end: f.date(u.period_end) }) },
          { label: t("admin.usage.day"), value: f.date(u.day) },
          { label: t("admin.usage.tier"), value: f.number(u.usage_tier) },
        ].map((s) => (
          <Card key={s.label} size="sm">
            <CardHeader><CardDescription>{s.label}</CardDescription><CardTitle className="text-xl tabular-nums">{s.value}</CardTitle></CardHeader>
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">{t("admin.usage.free.title")}</h2>
          <p className="max-w-prose text-sm text-muted-foreground text-pretty">{t("admin.usage.free.description")}</p>
        </div>
        {u.free.length === 0 ? (
          <Empty className="border"><EmptyHeader><EmptyTitle>{t("admin.usage.free.empty")}</EmptyTitle></EmptyHeader></Empty>
        ) : (
          <div className="rounded-2xl border">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent">
                <TableHead>{t("admin.usage.free.provider")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("admin.usage.free.group")}</TableHead>
                <TableHead className="w-1/2">{t("admin.usage.free.used")}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {u.free.map((r) => (
                  <TableRow key={`${r.provider}-${r.free_group}`}>
                    <TableCell className="font-medium">{r.provider}</TableCell>
                    <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">{r.free_group}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1.5">
                        <Progress value={pct(r.used_tokens, r.allowance_tokens)} aria-label={r.provider} className="h-2" />
                        <span className="text-xs text-muted-foreground tabular-nums">{t("admin.usage.free.ratio", { used: tokens(r.used_tokens), allowance: tokens(r.allowance_tokens), percent: pct(r.used_tokens, r.allowance_tokens) })}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">{t("admin.usage.spend.title")}</h2>
          <p className="max-w-prose text-sm text-muted-foreground text-pretty">{t("admin.usage.spend.description")}</p>
        </div>
        {u.scopes.length === 0 ? (
          <Empty className="border"><EmptyHeader><EmptyTitle>{t("admin.usage.spend.empty")}</EmptyTitle></EmptyHeader></Empty>
        ) : (
          <div className="rounded-2xl border">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent">
                <TableHead>{t("admin.usage.spend.scope")}</TableHead>
                <TableHead className="text-right">{t("admin.usage.spend.spent")}</TableHead>
                <TableHead className="hidden text-right sm:table-cell">{t("admin.usage.spend.reserved")}</TableHead>
                <TableHead className="text-right">{t("admin.usage.spend.cap")}</TableHead>
                <TableHead className="hidden w-40 md:table-cell">{t("admin.usage.spend.share")}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {u.scopes.map((s) => {
                  const share = pct(s.spent_usd_micros + s.reserved_usd_micros, s.cap_usd_micros)
                  return (
                    <TableRow key={s.scope}>
                      <TableCell className="font-medium">{s.scope === "global" ? t("admin.usage.spend.global") : <span className="font-mono text-xs">{s.scope}</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd(s.spent_usd_micros)}</TableCell>
                      <TableCell className="hidden text-right text-muted-foreground tabular-nums sm:table-cell">{usd(s.reserved_usd_micros)}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.cap_usd_micros > 0 ? usd(s.cap_usd_micros) : t("admin.usage.spend.noCap")}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {s.cap_usd_micros > 0 && <div className="flex items-center gap-2"><Progress value={share} aria-label={s.scope} className="h-2" /><span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{share}&nbsp;%</span></div>}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
