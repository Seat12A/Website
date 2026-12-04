/*
 * The "Instruction" tab of a fact-check: the circuit of docs/tower/cases.md in reading order. Cadrage, evidence for and
 * against, proposed notes, verdict, reviews, validation, automatic investigation. Each part shows only what the
 * person's permissions allow; what they may not do is read-only or disabled with the reason in a tooltip.
 */
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { EvidenceSection } from "./evidence-section"
import { FramingSection } from "./framing-section"
import { NotesSection } from "./notes-section"
import { ListSkeleton, LoadError, Sections, useLoad, type CaseOut } from "./shared"
import type { Ctx, Instruction, VerdictView } from "./instruction-types"
import { AiSection, ReviewsSection, ValidationSection, VerdictSection } from "./verdict-section"

export function InstructionTab({ caseId, onChanged }: { caseId: string; onChanged: () => void }) {
  const { t } = useI18n()
  const { me, has } = useSession()
  const kase = useLoad(() => call<CaseOut>("GET", `/v1/cases/${caseId}`), [caseId])
  const instruction = useLoad(() => call<Instruction>("GET", `/v1/cases/${caseId}/instruction`), [caseId])
  const verdict = useLoad(() => call<VerdictView>("GET", `/v1/cases/${caseId}/verdict`), [caseId])

  if (!has("cases:read")) return <p className="text-sm text-muted-foreground">{t("staff.gate.noAccessDescription")}</p>
  const error = kase.error ?? instruction.error ?? verdict.error
  const reload = () => { kase.reload(); instruction.reload(); verdict.reload() }
  if (!kase.data || !instruction.data || !verdict.data) {
    return error ? <LoadError error={error} onRetry={reload} /> : <ListSkeleton rows={6} />
  }
  const ctx: Ctx = {
    caseId, kase: kase.data, instruction: instruction.data, verdict: verdict.data,
    isInvestigator: !!me && kase.data.investigator_id === me.id,
    changed: () => { onChanged(); reload() },
  }
  return (
    <div className="flex flex-col gap-4">
      {error ? <LoadError error={error} onRetry={reload} /> : null}
      <Sections>
        <FramingSection ctx={ctx} />
        <EvidenceSection ctx={ctx} />
        <NotesSection ctx={ctx} />
        <VerdictSection ctx={ctx} />
        {has("cases:review") && <ReviewsSection ctx={ctx} />}
        {has("cases:decide") && <ValidationSection ctx={ctx} />}
        {has("factcheck:ai_request") && <AiSection ctx={ctx} />}
      </Sections>
    </div>
  )
}
