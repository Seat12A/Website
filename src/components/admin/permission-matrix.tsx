import * as React from "react"
import { CheckIcon, MinusIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { CRITICAL, PERMISSION_GROUPS } from "@/lib/permissions"
import type { PermState } from "./types"

/*
 * Permissions grouped as in src/lib/permissions.ts.
 * - mode "tri" (a person): Hérité / Accordé / Refusé per row, with the effective result and where it comes from.
 * - mode "binary" (a role): a switch per row (on = the role grants it).
 * `disabledReason(p)` returns the sentence for a locked row (anti-escalation, hierarchy, owner), shown in a tooltip.
 */
export interface PermissionMatrixProps {
  mode: "tri" | "binary"
  value: Record<string, PermState>
  onChange: (permission: string, next: PermState) => void
  /** tri: permission -> names of the roles granting it (base role included) */
  inherited?: Record<string, string[]>
  /** tri: the person is an owner: every permission is on */
  ownerAll?: boolean
  disabledReason?: (permission: string) => string | null
  readOnly?: boolean
  /** show only these groups (keys of PERMISSION_GROUPS); all by default */
  groups?: string[]
  /** show only the permissions this accepts (e.g. the modified ones) */
  filter?: (permission: string) => boolean
}

export function PermissionMatrix({ mode, value, onChange, inherited = {}, ownerAll = false, disabledReason, readOnly = false, groups, filter }: PermissionMatrixProps) {
  const { t, locale } = useI18n()
  return (
    <div className="flex flex-col gap-6">
      {PERMISSION_GROUPS.filter((g) => !groups || groups.includes(g.key)).map((group) => {
        const rows = filter ? group.permissions.filter(filter) : group.permissions
        if (rows.length === 0) return null
        const granted = group.permissions.filter((p) => mode === "binary" ? value[p] === "allow" : effective(p, value[p] ?? null, inherited[p], ownerAll)).length
        return (
          <section key={group.key} className="flex flex-col gap-1" aria-labelledby={`pm-${group.key}`}>
            <div className="flex items-baseline justify-between gap-2 px-3.5">
              <h3 id={`pm-${group.key}`} className="text-sm font-semibold">{valueLabel(t, locale, "permissionGroups", group.key)}</h3>
              <span className="text-xs text-muted-foreground tabular-nums">{t("admin.matrix.count", { granted, total: group.permissions.length })}</span>
            </div>
            <ItemGroup className="gap-0">
              {rows.map((p) => {
                const state = value[p] ?? null
                const reason = readOnly ? null : disabledReason?.(p) ?? null
                const locked = readOnly || !!reason
                const roles = inherited[p] ?? []
                const on = mode === "binary" ? state === "allow" : effective(p, state, roles, ownerAll)
                const control = mode === "binary" ? (
                  <Switch checked={on} disabled={locked} aria-label={t(`permissions.${p}.label`)} onCheckedChange={(v) => onChange(p, v ? "allow" : null)} />
                ) : (
                  <ToggleGroup type="single" variant="outline" size="sm" spacing={0} value={state ?? "inherit"} disabled={locked} aria-label={t(`permissions.${p}.label`)}
                    onValueChange={(v) => v && onChange(p, v === "inherit" ? null : (v as PermState))}>
                    <ToggleGroupItem value="inherit">{t("admin.matrix.inherit")}</ToggleGroupItem>
                    <ToggleGroupItem value="allow">{t("admin.matrix.allow")}</ToggleGroupItem>
                    <ToggleGroupItem value="deny">{t("admin.matrix.deny")}</ToggleGroupItem>
                  </ToggleGroup>
                )
                return (
                  <Item key={p} size="xs" className="rounded-none border-0 border-b border-border/60 last:border-b-0 sm:flex-nowrap">
                    <ItemContent>
                      <ItemTitle className="flex-wrap">
                        {t(`permissions.${p}.label`)}
                        {CRITICAL.has(p) && <Badge variant="outline">{t("admin.matrix.critical")}</Badge>}
                      </ItemTitle>
                      <ItemDescription className="line-clamp-none text-xs">{t(`permissions.${p}.description`)}</ItemDescription>
                      {mode === "tri" && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          {on ? <CheckIcon className="size-3.5 text-primary" aria-hidden /> : <MinusIcon className="size-3.5" aria-hidden />}
                          <span className={on ? "text-foreground" : undefined}>
                            {ownerAll ? t("admin.matrix.source.owner")
                              : state === "deny" ? t("admin.matrix.source.denied")
                              : state === "allow" ? t("admin.matrix.source.allowed")
                              : roles.length ? t("admin.matrix.source.roles", { roles: roles.join(", ") })
                              : t("admin.matrix.source.none")}
                          </span>
                        </p>
                      )}
                    </ItemContent>
                    <ItemActions>
                      {reason ? (
                        <Tooltip>
                          <TooltipTrigger asChild><span tabIndex={0} className="inline-flex rounded-4xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">{control}</span></TooltipTrigger>
                          <TooltipContent className="max-w-64 text-pretty">{reason}</TooltipContent>
                        </Tooltip>
                      ) : control}
                    </ItemActions>
                  </Item>
                )
              })}
            </ItemGroup>
          </section>
        )
      })}
    </div>
  )
}

/* (roles ∪ allow) − deny; an owner has everything. */
export function effective(_p: string, state: PermState, roles: string[] | undefined, ownerAll = false) {
  if (ownerAll) return true
  if (state === "deny") return false
  return state === "allow" || (roles?.length ?? 0) > 0
}

/* Small selector of permission groups (one group at a time, never all the permissions at once). */
export function PermissionGroupPicker({ value, onChange, counts }: { value: string; onChange: (key: string) => void; counts?: Record<string, number> }) {
  const { t, locale } = useI18n()
  return (
    <ToggleGroup type="single" variant="outline" size="sm" spacing={1} value={value} onValueChange={(v) => v && onChange(v)} className="flex-wrap justify-start" aria-label={t("admin.matrix.groups")}>
      {PERMISSION_GROUPS.map((g) => (
        <ToggleGroupItem key={g.key} value={g.key} className="min-h-11 sm:min-h-8">
          {valueLabel(t, locale, "permissionGroups", g.key)}
          {counts && <span className="text-xs text-muted-foreground tabular-nums">{counts[g.key] ?? 0}</span>}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export const groupCount = (value: Record<string, PermState>, want: (s: PermState) => boolean) =>
  Object.fromEntries(PERMISSION_GROUPS.map((g) => [g.key, g.permissions.filter((p) => want(value[p] ?? null)).length]))
