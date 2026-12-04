import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { optionLabel } from "@/components/sources/kit"
import type { AccountRef } from "@/components/sources/badges/model"

/** An account as the team must see it: platform and native id (strings). A stored handle is shown only as a hint. */
export function Account({ a, showPlatform = true }: { a: AccountRef | null; showPlatform?: boolean }) {
  const { t, locale } = useI18n()
  if (!a) return <span className="text-muted-foreground">{t("common.unknown")}</span>
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate tabular-nums">{a.label ?? a.external_id}</span>
      <span className="truncate text-xs text-muted-foreground tabular-nums">
        {showPlatform && `${valueLabel(t, locale, "platforms", a.platform)} `}{a.label ? a.external_id : ""}
      </span>
    </span>
  )
}

export function StatusBadge({ status, group }: { status: string; group: string }) {
  const { t, locale } = useI18n()
  const text = optionLabel(t, locale, `badges.${group}`, status)
  const variant = status === "active" || status === "approved" || status === "resolved" ? "secondary" : status === "blocked" || status === "rejected" ? "destructive" : "outline"
  return <Badge variant={variant}>{text}</Badge>
}
