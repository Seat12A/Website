import type { CaseOut } from "./shared"
import type { VerdictOut } from "./verdict-form"

export interface Framing {
  neutral_claim: string; true_if: string; false_if: string; intuition: string; hypotheses: string[]; framed_by: string
  research_started_at: string | null; revisions: number; updated_at: string
}
export interface Contribution {
  id: string; status: string; mine: boolean; contributed_by: string | null; contributor_account_id: string | null
  decided_by: string | null; decision_reason: string | null; decided_at: string | null; created_at: string
}
export interface Evidence extends Contribution {
  side: string; summary: string; url: string | null; quote: string | null; source_rank: string; origin: string
  competent: boolean; stakeholder: boolean; discriminating: boolean; source_date: string | null; ai_assisted: boolean; conflict_of_interest: string | null
}
export interface NoteProposal extends Contribution { text: string; lang: string; links: string[]; ai_assisted: boolean; conflict_of_interest: string | null }
export interface Instruction { framing: Framing | null; evidence: Evidence[]; notes: NoteProposal[] }
export interface Review {
  decision: string; reviewer: string; best_objection: string; objection_answer: string | null; orientation: Record<string, boolean>
  premortem: string | null; comment: string | null; premortem_suggested: boolean; created_at: string
}
export interface VerdictView { case: string; published: VerdictOut | null; open?: VerdictOut | null; reviews?: Review[]; premortem_suggested: boolean; under_investigation: boolean }

/** What every section of the tab needs to know about the case and the person. */
export interface Ctx {
  caseId: string; kase: CaseOut; isInvestigator: boolean; instruction: Instruction; verdict: VerdictView; changed: () => void
}
