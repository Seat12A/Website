import * as React from "react"
import { toast } from "sonner"
import { LaptopIcon, LogOutIcon, SmartphoneIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { call } from "@/lib/tower-browser"
import { accountError } from "@/lib/account-errors"
import { parseUserAgent } from "@/lib/user-agent"
import { valueLabel } from "@/lib/format"
import { ConfirmDialog, SectionError, SectionSkeleton, useLoad } from "@/components/settings/shared"

interface AuthSession { id: string; kind: string; method: string | null; client_id: string | null; user_agent: string | null; created_at: string; last_seen_at: string; current?: boolean }

/* The open sessions of the account (GET /v1/auth/sessions), each revocable; "sign out the others" in one step. */
export function SessionsSettings() {
  const { t, f, locale } = useI18n()
  const state = useLoad(() => call<AuthSession[]>("GET", "/v1/auth/sessions"))
  const [revokingOthers, setRevokingOthers] = React.useState(false)
  if (state.loading) return <SectionSkeleton />
  if (!state.data) return <SectionError message={state.error ?? ""} onRetry={state.reload} />
  const sessions = [...state.data].sort((a, b) => Number(!!b.current) - Number(!!a.current) || b.last_seen_at.localeCompare(a.last_seen_at))
  const others = sessions.filter((s) => !s.current)

  const deviceName = (s: AuthSession) => {
    if (s.client_id) return s.client_id
    const d = parseUserAgent(s.user_agent)
    if (d.browser && d.os) return t("settings.sessions.device", { browser: d.browser, os: d.os })
    return d.browser ?? d.os ?? t("settings.sessions.unknown")
  }
  async function revoke(s: AuthSession) {
    try { await call("DELETE", `/v1/auth/sessions/${encodeURIComponent(s.id)}`); toast.success(t("settings.sessions.revoked")); await state.reload() }
    catch (e) { toast.error(accountError(e, t, locale, f)) }
  }
  async function revokeOthers() {
    try {
      await Promise.all(others.map((s) => call("DELETE", `/v1/auth/sessions/${encodeURIComponent(s.id)}`)))
      toast.success(t("settings.sessions.revokedOthers"))
    } catch (e) { toast.error(accountError(e, t, locale, f)) }
    await state.reload()
  }

  return (
    <FieldSet>
      <FieldLegend>{t("settings.sessions.title")}</FieldLegend>
      <FieldDescription>{t("settings.sessions.description")}</FieldDescription>
      {sessions.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>{t("settings.sessions.emptyTitle")}</EmptyTitle><EmptyDescription>{t("settings.sessions.emptyDescription")}</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <ItemGroup className="gap-0">
          {sessions.map((s, i) => {
            const Icon = parseUserAgent(s.user_agent).mobile ? SmartphoneIcon : LaptopIcon
            return (
              <div key={s.id} className="contents">
                {i > 0 && <ItemSeparator className="my-0" />}
                <Item className="px-0 py-2.5">
                  <ItemMedia variant="icon"><Icon /></ItemMedia>
                  <ItemContent>
                    <ItemTitle>
                      {deviceName(s)}
                      {s.current && <Badge variant="secondary">{t("settings.sessions.current")}</Badge>}
                      {s.kind !== "web" && <Badge variant="outline">{hasKey(locale, `settings.sessions.kinds.${s.kind}`) ? t(`settings.sessions.kinds.${s.kind}`) : s.kind}</Badge>}
                    </ItemTitle>
                    <ItemDescription className="text-xs">
                      {s.method ? t("settings.sessions.via", { method: valueLabel(t, locale, "signInMethods", s.method) }) : t("settings.sessions.started", { date: f.date(s.created_at) })}
                    </ItemDescription>
                    <ItemDescription className="text-xs" title={f.dateTime(s.last_seen_at)}>{t("settings.sessions.lastSeen", { when: f.relative(s.last_seen_at) })}</ItemDescription>
                  </ItemContent>
                  {!s.current && (
                    <ItemActions>
                      <Button variant="ghost" size="sm" onClick={() => revoke(s)}><LogOutIcon data-icon="inline-start" />{t("settings.sessions.revoke")}</Button>
                    </ItemActions>
                  )}
                </Item>
              </div>
            )
          })}
        </ItemGroup>
      )}
      {others.length > 0 && (
        <Button variant="outline" className="w-fit" onClick={() => setRevokingOthers(true)}>{t("settings.sessions.revokeOthers")}</Button>
      )}
      <ConfirmDialog open={revokingOthers} onOpenChange={setRevokingOthers}
        title={t("settings.sessions.revokeOthersTitle", { count: others.length })}
        description={t("settings.sessions.revokeOthersDescription")}
        action={t("settings.sessions.revokeOthers")} onConfirm={revokeOthers} />
    </FieldSet>
  )
}
