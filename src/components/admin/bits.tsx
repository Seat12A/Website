import { BanIcon, ShieldAlertIcon } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { initials } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import type { AccountOut, Role } from "./types"

export function AccountAvatar({ name, size }: { name: string | null; size?: "sm" | "default" | "lg" }) {
  return <Avatar size={size}><AvatarFallback>{initials(name)}</AvatarFallback></Avatar>
}

/* Highest explicit role of an account, or null (the base role is implicit). */
export const highestRole = (a: Pick<AccountOut, "roles">): Role | null =>
  [...a.roles].sort((x, y) => y.position - x.position)[0] ?? null

export function RoleBadge({ role }: { role: Pick<Role, "name" | "kind"> }) {
  return <Badge variant={role.kind === "custom" ? "secondary" : "outline"}>{role.name}</Badge>
}

export function StatusBadge({ status }: { status: string }) {
  const { t, locale } = useI18n()
  const label = valueLabel(t, locale, "accountStatus", status)
  if (status === "banned") return <Badge variant="destructive"><BanIcon data-icon="inline-start" />{label}</Badge>
  if (status === "restricted") return <Badge variant="outline"><ShieldAlertIcon data-icon="inline-start" />{label}</Badge>
  return <Badge variant="secondary">{label}</Badge>
}

export const accountName = (a: Pick<AccountOut, "display_name" | "id">, fallback: string) => a.display_name || `${fallback} ${a.id}`
