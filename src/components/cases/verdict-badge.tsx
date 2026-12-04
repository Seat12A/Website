/*
 * A verdict: a dot in the verdict colour plus its label, never the colour alone. Shared by the fact-check workspace,
 * the corrections log and staff screens. Colours: --v-* in global.css (teal, sage, amber, coral, grey: no red/blue).
 */
import { Badge } from "@/components/ui/badge"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { cn } from "@/lib/utils"

export function VerdictDot({ veracity, className }: { veracity: string | null | undefined; className?: string }) {
  return <span aria-hidden="true" data-veracity={veracity ?? undefined} className={cn("inline-block size-2 shrink-0 rounded-full bg-(--v)", className)} />
}

export function VerdictBadge({ veracity, className }: { veracity: string | null | undefined; className?: string }) {
  const { t, locale } = useI18n()
  if (!veracity) return null
  return (
    <Badge variant="outline" data-veracity={veracity} className={cn("gap-1.5 text-(--v)", className)}>
      <VerdictDot veracity={veracity} />
      {valueLabel(t, locale, "veracity", veracity)}
    </Badge>
  )
}
