/*
 * REFERENCE PAGE for the redesign: how a page is built. One island rooted in <AppShell>; content in a child that uses
 * useI18n(); public data rendered by the server (props), so the page works without JavaScript and is indexable.
 * The public log of corrections (GET /v1/corrections): each corrected version of a published verdict, newest first.
 */
import { ArrowUpRightIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Item, ItemContent, ItemDescription, ItemFooter, ItemGroup, ItemHeader, ItemSeparator } from "@/components/ui/item"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"

export interface Correction { id: string; case: string; version: number; kind: string; reason: string; previous_veracity: string | null; veracity: string | null; date: string | null }

type Props = PageProps & { items: Correction[]; next: string | null; failed: boolean }

export function CorrectionsPage(props: Props) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="corrections" breadcrumb={[{ key: "nav.corrections" }]}>
      <Corrections {...props} />
    </AppShell>
  )
}

function Corrections({ items, next, failed }: Props) {
  const { t, f, locale } = useI18n()
  return (
    <PageBody>
      <PageHeader title={t("corrections.title")} description={t("corrections.description")} />
      {failed ? (
        <Alert variant="destructive">
          <AlertTitle>{t("corrections.unavailable")}</AlertTitle>
          <AlertDescription>{t("common.errors.network")}</AlertDescription>
        </Alert>
      ) : items.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("corrections.emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("corrections.emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup>
          {items.map((e, i) => (
            <div key={e.id} className="contents">
              {i > 0 && <ItemSeparator />}
              <Item className="px-0">
                <ItemContent>
                  <ItemHeader className="justify-start gap-2">
                    <Badge variant="secondary">{valueLabel(t, locale, "correctionKinds", e.kind)}</Badge>
                    {e.date && <time className="text-xs text-muted-foreground" dateTime={e.date} title={f.dateTime(e.date)}>{f.date(e.date)}</time>}
                    <span className="text-xs text-muted-foreground tabular-nums">{t("corrections.version", { version: e.version })}</span>
                  </ItemHeader>
                  <ItemDescription className="line-clamp-none text-foreground">{e.reason}</ItemDescription>
                  {e.previous_veracity && e.veracity && e.previous_veracity !== e.veracity && (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <VerdictBadge veracity={e.previous_veracity} />
                      <span>{t("corrections.became")}</span>
                      <VerdictBadge veracity={e.veracity} />
                    </div>
                  )}
                  <ItemFooter className="justify-start">
                    <Button variant="link" size="sm" className="px-0" asChild>
                      <a href={`/fact-checks/${e.case}`}>{t("corrections.open")}<ArrowUpRightIcon data-icon="inline-end" /></a>
                    </Button>
                  </ItemFooter>
                </ItemContent>
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
      {next && (
        <Button variant="outline" className="w-fit" asChild>
          <a href={`/corrections?avant=${next}`}>{t("corrections.older")}</a>
        </Button>
      )}
    </PageBody>
  )
}
