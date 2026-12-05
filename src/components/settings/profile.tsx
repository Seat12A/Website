import type * as React from "react"
import { CopyIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { useI18n } from "@/i18n/react"
import { useSession } from "@/components/app/session"
import { useCopy } from "@/components/settings/shared"
import { valueLabel } from "@/lib/format"

/* Who the person is for Tower. There is no endpoint to rename oneself (docs/tower/api-reference.md): read-only. */
export function ProfileSettings() {
  const { t, f, locale } = useI18n()
  const { me } = useSession()
  const copy = useCopy()
  if (!me) return null
  const publicRoles = me.roles.filter((r) => r.public)
  return (
    <FieldSet>
      <FieldLegend>{t("settings.profile.title")}</FieldLegend>
      <FieldDescription>{t("settings.profile.description")}</FieldDescription>
      {me.status === "restricted" && (
        <Alert>
          <AlertTitle>{t("settings.profile.restrictedTitle")}</AlertTitle>
          <AlertDescription>
            {me.restricted_until
              ? t("settings.profile.restrictedUntil", { date: f.dateTime(me.restricted_until) })
              : t("settings.profile.restrictedOpen")}
          </AlertDescription>
        </Alert>
      )}
      <ItemGroup className="gap-0">
        <Row label={t("settings.profile.name")}>
          <ItemTitle>
            {me.display_name ?? t("settings.profile.unnamed")}
            {me.is_owner && <Badge variant="secondary">{t("settings.profile.owner")}</Badge>}
          </ItemTitle>
          <ItemDescription className="text-xs">{t("settings.profile.nameNote")}</ItemDescription>
        </Row>
        <ItemSeparator className="my-0" />
        <Row label={t("settings.profile.roles")}>
          <div className="flex flex-wrap gap-1.5">
            {publicRoles.length
              ? publicRoles.map((r) => <Badge key={r.id} variant="secondary">{r.name}</Badge>)
              : <span className="text-sm text-muted-foreground">{t("settings.profile.noRoles")}</span>}
          </div>
        </Row>
        <ItemSeparator className="my-0" />
        <Row label={t("settings.profile.status")}>
          <div><Badge variant={me.status === "active" ? "secondary" : "outline"}>{valueLabel(t, locale, "accountStatus", me.status)}</Badge></div>
        </Row>
        <ItemSeparator className="my-0" />
        <Row label={t("settings.profile.memberSince")}>
          <ItemTitle><time dateTime={me.created_at}>{f.date(me.created_at)}</time></ItemTitle>
        </Row>
        <ItemSeparator className="my-0" />
        <Row label={t("settings.profile.accountId")} actions={
          <Button variant="outline" size="sm" onClick={() => copy(me.id)}>
            <CopyIcon data-icon="inline-start" />{t("common.copy")}
          </Button>
        }>
          <ItemTitle className="font-mono tabular-nums">{me.id}</ItemTitle>
        </Row>
      </ItemGroup>
    </FieldSet>
  )
}

/* A label on the left (a column on wide screens), its value on the right. */
function Row({ label, actions, children }: { label: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Item className="items-start px-0 py-3 sm:flex-nowrap">
      <ItemDescription className="w-36 shrink-0 pt-0.5">{label}</ItemDescription>
      <ItemContent>{children}</ItemContent>
      {actions && <ItemActions>{actions}</ItemActions>}
    </Item>
  )
}
