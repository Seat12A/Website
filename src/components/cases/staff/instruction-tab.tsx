/*
 * The "Instruction" tab of a fact-check: the circuit of docs/tower/cases.md behind a sub-navigation, one topic at a time
 * (overview, framing, elements, notes, verdict, review, validation). The topic is kept in the address: #instruction/elements.
 * Each part shows only what the person's permissions allow; what they may not do is read-only or disabled with the reason.
 */
import * as React from "react"
import { CheckIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { EvidenceSection } from "./evidence-section"
import { FramingSection } from "./framing-section"
import { Overview, TOPICS, useSteps, type Intent, type Topic } from "./instruction-overview"
import { NotesSection } from "./notes-section"
import { ListSkeleton, LoadError, useLoad, type CaseOut } from "./shared"
import type { Ctx, Instruction, VerdictView } from "./instruction-types"
import { ReviewsSection, ValidationSection, VerdictSection } from "./verdict-section"

const readTopic = (): Topic => {
  const m = typeof location === "undefined" ? null : location.hash.match(/^#instruction\/(\w+)/)
  return m && (TOPICS as string[]).includes(m[1]) ? (m[1] as Topic) : "overview"
}

export function InstructionTab({ caseId, onChanged }: { caseId: string; onChanged: () => void }) {
  const { t } = useI18n()
  const { me, has } = useSession()
  const [topic, setTopic] = React.useState<Topic>("overview")
  const [intent, setIntent] = React.useState<Intent | undefined>()
  const kase = useLoad(() => call<CaseOut>("GET", `/v1/cases/${caseId}`), [caseId])
  const instruction = useLoad(() => call<Instruction>("GET", `/v1/cases/${caseId}/instruction`), [caseId])
  const verdict = useLoad(() => call<VerdictView>("GET", `/v1/cases/${caseId}/verdict`), [caseId])

  React.useEffect(() => {
    setTopic(readTopic())
    const on = () => { setTopic(readTopic()); setIntent(undefined) }
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  const go = React.useCallback((next: Topic, why?: Intent) => {
    setTopic(next); setIntent(why)
    history.replaceState(null, "", next === "overview" ? "#instruction" : `#instruction/${next}`)
  }, [])

  const error = kase.error ?? instruction.error ?? verdict.error
  const reload = () => { kase.reload(); instruction.reload(); verdict.reload() }
  const ctx: Ctx | null = kase.data && instruction.data && verdict.data ? {
    caseId, kase: kase.data, instruction: instruction.data, verdict: verdict.data,
    isInvestigator: !!me && kase.data.investigator_id === me.id,
    changed: () => { onChanged(); reload() },
  } : null
  const steps = useSteps(ctx ?? ({ kase: { status: "" }, instruction: { framing: null, evidence: [], notes: [] }, verdict: { published: null, premortem_suggested: false, under_investigation: false }, isInvestigator: false } as unknown as Ctx))

  if (!has("cases:read")) return <p className="text-sm text-muted-foreground">{t("staff.gate.noAccessDescription")}</p>
  if (!ctx) return error ? <LoadError error={error} onRetry={reload} /> : <ListSkeleton rows={6} />
  const visible = ["overview", ...steps.map((s) => s.topic)] as Topic[]
  const current: Topic = visible.includes(topic) ? topic : "overview"
  const key = `${current}-${intent ?? ""}`

  return (
    <div className="flex flex-col gap-5">
      {error ? <LoadError error={error} onRetry={reload} /> : null}
      <nav aria-label={t("staff.nav.label")} className="-mx-1 overflow-x-auto px-1 pb-1">
        <ToggleGroup type="single" variant="outline" size="sm" spacing={0} value={current} onValueChange={(v) => v && go(v as Topic)} className="w-max">
          <ToggleGroupItem value="overview">{t("staff.nav.overview")}</ToggleGroupItem>
          {steps.map((s) => (
            <ToggleGroupItem key={s.topic} value={s.topic} className="gap-1.5">
              {t(`staff.nav.${s.topic}`)}
              {s.count ? <span className="text-muted-foreground tabular-nums">{s.count}</span> : null}
              {s.pending > 0 && <Badge variant="secondary" className="h-4 px-1.5">{t("staff.nav.pending", { count: s.pending })}</Badge>}
              {(s.topic === "framing" || s.topic === "validation") && s.done && <CheckIcon aria-label={t("staff.overview.done")} />}
              {s.topic === "verdict" && s.started && <span className="text-xs text-muted-foreground">{s.state}</span>}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </nav>
      {current === "overview" && <Overview ctx={ctx} steps={steps} go={go} />}
      {current === "framing" && <FramingSection key={key} ctx={ctx} defaultEditing={intent === "edit"} />}
      {current === "elements" && <EvidenceSection key={key} ctx={ctx} defaultOpen={intent === "add"} />}
      {current === "notes" && <NotesSection key={key} ctx={ctx} defaultOpen={intent === "add"} />}
      {current === "verdict" && <VerdictSection key={key} ctx={ctx} defaultEditing={intent === "edit"} />}
      {current === "review" && <ReviewsSection ctx={ctx} />}
      {current === "validation" && <ValidationSection ctx={ctx} />}
    </div>
  )
}
