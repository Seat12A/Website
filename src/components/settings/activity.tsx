import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { call, qs } from "@/lib/tower-browser"
import { accountError } from "@/lib/account-errors"
import { useSession } from "@/components/app/session"
import { SectionError, SectionSkeleton, useLoad } from "@/components/settings/shared"
import { toast } from "sonner"

interface Entry { id: string; created_at: string; actor: string; channel: string | null; action: string; outcome: string; target_type: string | null; target_id: string | null; reason: string | null }
interface Page { items: Entry[]; next_before: string | null }
const PER_PAGE = 20

/* The account's own audit log (GET /v1/audit?account_id=<me>: allowed for oneself without audit:read). */
export function ActivitySettings() {
  const { t, f, locale } = useI18n()
  const { me } = useSession()
  const first = useLoad(() => call<Page>("GET", `/v1/audit${qs({ account_id: me?.id, limit: PER_PAGE })}`))
  const [more, setMore] = React.useState<Entry[]>([])
  const [next, setNext] = React.useState<string | null | undefined>(undefined)
  const [busy, setBusy] = React.useState(false)
  if (first.loading) return <SectionSkeleton rows={5} />
  if (!first.data) return <SectionError message={first.error ?? ""} onRetry={first.reload} />
  const cursor = next === undefined ? first.data.next_before : next
  const items = [...first.data.items, ...more]

  async function older() {
    setBusy(true)
    try {
      const page = await call<Page>("GET", `/v1/audit${qs({ account_id: me?.id, limit: PER_PAGE, before: cursor })}`)
      setMore((m) => [...m, ...page.items]); setNext(page.next_before)
    } catch (e) { toast.error(accountError(e, t, locale, f)) }
    finally { setBusy(false) }
  }
  const label = (a: string) => (hasKey(locale, `settings.activity.actions.${a}`) ? t(`settings.activity.actions.${a}`) : a)

  return (
    <FieldSet>
      <FieldLegend>{t("settings.activity.title")}</FieldLegend>
      <FieldDescription>{t("settings.activity.description")}</FieldDescription>
      {items.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>{t("settings.activity.emptyTitle")}</EmptyTitle><EmptyDescription>{t("settings.activity.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <ItemGroup className="gap-0">
          {items.map((e, i) => (
            <div key={e.id} className="contents">
              {i > 0 && <ItemSeparator className="my-0" />}
              <Item size="xs" className="px-0">
                <ItemContent>
                  <ItemTitle>
                    {label(e.action)}
                    {e.outcome === "denied" && <Badge variant="outline">{t("settings.activity.denied")}</Badge>}
                  </ItemTitle>
                  {e.reason && <ItemDescription className="text-xs">{e.reason}</ItemDescription>}
                </ItemContent>
                <ItemActions>
                  <time className="text-xs text-muted-foreground tabular-nums" dateTime={e.created_at} title={f.dateTime(e.created_at)}>{f.relative(e.created_at)}</time>
                </ItemActions>
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
      {cursor && (
        <Button variant="outline" className="w-fit" onClick={older} disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}{t("settings.activity.older")}
        </Button>
      )}
    </FieldSet>
  )
}
