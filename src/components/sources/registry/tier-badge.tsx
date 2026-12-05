import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n/react"
import { optionLabel } from "@/components/sources/kit"
import { tierVariant } from "@/components/sources/registry/model"

export function TierBadge({ tier }: { tier: string }) {
  const { t, locale } = useI18n()
  return <Badge variant={tierVariant(tier)}>{optionLabel(t, locale, "registry.tiers", tier)}</Badge>
}
