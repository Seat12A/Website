/*
 * The "Instruction" tab of a fact-check: the circuit of docs/tower/cases.md as a list of steps on the left (which is also
 * the overview: state of each step, "À vous" where the person has something to do) and the selected step on the right,
 * one at a time. Narrow panes get the steps in a Select. The step is kept in the address (#instruction/elements); with
 * none, the tab opens on the person's next action. Each step shows only what the person's permissions allow.
 */
import * as React from "react"
import { ArrowRightIcon } from "lucide-react"
import { Alert, AlertAction, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { EvidenceSection } from "./evidence-section"
import { FramingSection } from "./framing-section"
import { defaultStep, nextStep, StepList, StepSelect, TOPICS, useSteps, type Intent, type Topic } from "./instruction-steps"
import { NotesSection } from "./notes-section"
import { ListSkeleton, LoadError, useLoad, type CaseOut } from "./shared"
import type { Ctx, Instruction, VerdictView } from "./instruction-types"
import { AiRequestButton, ReviewsSection, ValidationSection, VerdictSection } from "./verdict-section"

const readTopic = (): Topic | null => {
  const m = typeof location === "undefined" ? null : location.hash.match(/^#instruction\/(\w+)/)
  return m && (TOPICS as string[]).includes(m[1]) ? (m[1] as Topic) : null
}

const EMPTY = { kase: { status: "" }, instruction: { framing: null, evidence: [], notes: [] }, verdict: { published: null, premortem_suggested: false, under_investigation: false }, isInvestigator: false } as unknown as Ctx

export function InstructionTab({ caseId, onChanged }: { caseId: string; onChanged: () => void }) {
  const { t } = useI18n()
  const { me, has, can } = useSession()
  /* null: no step chosen yet, the tab follows the person's next action */
  const [topic, setTopic] = React.useState<Topic | null>(readTopic)
  const [intent, setIntent] = React.useState<Intent | undefined>()
  const kase = useLoad(() => call<CaseOut>("GET", `/v1/cases/${caseId}`), [caseId])
  const instruction = useLoad(() => call<Instruction>("GET", `/v1/cases/${caseId}/instruction`), [caseId])
  const verdict = useLoad(() => call<VerdictView>("GET", `/v1/cases/${caseId}/verdict`), [caseId])

  React.useEffect(() => {
    const on = () => { setTopic(readTopic()); setIntent(undefined) }
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  /* another fact-check: back to its own next action, unless the address names a step */
  const firstCase = React.useRef(caseId)
  React.useEffect(() => {
    if (firstCase.current === caseId) return
    firstCase.current = caseId
    setTopic(readTopic()); setIntent(undefined)
  }, [caseId])
  const go = React.useCallback((next: Topic, why?: Intent) => {
    setTopic(next); setIntent(why)
    history.replaceState(null, "", `${location.pathname}${location.search}#instruction/${next}`)
  }, [])

  const error = kase.error ?? instruction.error ?? verdict.error
  const reload = () => { kase.reload(); instruction.reload(); verdict.reload() }
  const ctx: Ctx | null = kase.data && instruction.data && verdict.data ? {
    caseId, kase: kase.data, instruction: instruction.data, verdict: verdict.data,
    isInvestigator: !!me && kase.data.investigator_id === me.id,
    changed: () => { onChanged(); reload() },
  } : null
  const steps = useSteps(ctx ?? EMPTY)

  if (!has("cases:read")) return <p className="text-sm text-muted-foreground">{t("staff.gate.noAccessDescription")}</p>
  if (!ctx) return error ? <LoadError error={error} onRetry={reload} /> : <ListSkeleton rows={6} />
  const visible = steps.map((s) => s.topic)
  const current: Topic = topic && visible.includes(topic) ? topic : defaultStep(steps, ctx.kase.status)
  const mine = nextStep(steps, ctx.kase.status)
  const key = `${current}-${intent ?? ""}`

  return (
    <div className="flex flex-col gap-5 @container/instruction">
      {error ? <LoadError error={error} onRetry={reload} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {ctx.isInvestigator ? t("staff.overview.youInvestigate") : ctx.kase.investigator_id ? t("staff.overview.investigator", { who: ctx.kase.assigned_to ?? ctx.kase.investigator_id }) : t("staff.overview.noInvestigator")}
        </p>
        {can("factcheck:ai_request") && <AiRequestButton ctx={ctx} />}
      </div>
      {mine?.next && mine.topic !== current && (
        <Alert>
          <ArrowRightIcon />
          <AlertTitle>{t("staff.steps.next", { step: t(`staff.nav.${mine.topic}`) })}</AlertTitle>
          <AlertAction><Button size="sm" onClick={() => go(mine.topic, mine.next!.intent)}>{mine.next.label}</Button></AlertAction>
        </Alert>
      )}
      <div className="flex flex-col gap-5 @2xl/instruction:flex-row @2xl/instruction:gap-8">
        <div className="@2xl/instruction:hidden"><StepSelect steps={steps} current={current} mine={mine?.topic ?? null} onSelect={(s) => go(s)} /></div>
        <div className="hidden w-56 shrink-0 @2xl/instruction:block">
          <StepList steps={steps} current={current} mine={mine?.topic ?? null} onSelect={(s) => go(s)} />
        </div>
        <div className="min-w-0 flex-1 @container/step">
          {current === "framing" && <FramingSection key={key} ctx={ctx} defaultEditing={intent === "edit"} />}
          {current === "elements" && <EvidenceSection key={key} ctx={ctx} defaultOpen={intent === "add"} />}
          {current === "notes" && <NotesSection key={key} ctx={ctx} defaultOpen={intent === "add"} />}
          {current === "verdict" && <VerdictSection key={key} ctx={ctx} defaultEditing={intent === "edit"} />}
          {current === "review" && <ReviewsSection ctx={ctx} />}
          {current === "validation" && <ValidationSection ctx={ctx} />}
        </div>
      </div>
    </div>
  )
}
