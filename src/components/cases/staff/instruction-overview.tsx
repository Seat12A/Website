/*
 * "Vue d'ensemble" of the instruction circuit: one line per step (like the sub-tasks of an issue) with its state, who did
 * it, and the single next action the current person can take. The same summary feeds the badges of the sub-navigation.
 */
import { CheckCircle2Icon, CircleDashedIcon, CircleDotIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { cn } from "@/lib/utils"
import { orientationDone } from "./verdict-form"
import type { Ctx } from "./instruction-types"
import { AiRequestButton } from "./verdict-section"
import { useIsMe } from "./shared"

export type Topic = "overview" | "framing" | "elements" | "notes" | "verdict" | "review" | "validation"
export type Intent = "edit" | "add"
export const TOPICS: Topic[] = ["overview", "framing", "elements", "notes", "verdict", "review", "validation"]

export interface Step {
  topic: Exclude<Topic, "overview">; done: boolean; started: boolean; state: string; count: number | null; pending: number
  who: string | null; next: { label: string; topic: Topic; intent?: Intent; primary?: boolean } | null
}

export function useSteps(ctx: Ctx): Step[] {
  const { t, locale } = useI18n()
  const { can, has } = useSession()
  const isMe = useIsMe()
  const { kase, instruction, verdict, isInvestigator } = ctx
  const status = kase.status
  const { framing, evidence, notes } = instruction
  const { open, published } = verdict
  const reviews = verdict.reviews ?? []
  const accepted = evidence.filter((e) => e.status === "accepted").length
  const pendingEvidence = evidence.filter((e) => e.status === "proposed").length
  const canDecideContrib = isInvestigator || can("cases:decide")
  const approved = reviews.some((r) => r.decision === "approve")
  const author = isMe(open?.drafted_by)

  const framingStep: Step = {
    topic: "framing", done: !!framing, started: !!framing, state: framing ? t("staff.overview.written") : t("staff.overview.toWrite"), count: null, pending: 0, who: framing?.framed_by ?? null,
    next: !framing && can("cases:review") && status === "investigating" && isInvestigator ? { label: t("staff.framing.write"), topic: "framing", intent: "edit", primary: true } : null,
  }
  const elementsStep: Step = {
    topic: "elements", done: accepted > 0, started: evidence.length > 0, count: evidence.length, pending: pendingEvidence,
    state: evidence.length ? t("staff.overview.elementsState", { count: evidence.length, accepted }) : t("staff.overview.noElements"), who: null,
    next: pendingEvidence > 0 && canDecideContrib ? { label: t("staff.overview.decide", { count: pendingEvidence }), topic: "elements", primary: true }
      : accepted === 0 && ["requested", "investigating"].includes(status) && (can("cases:contribute") || isInvestigator) && !(isInvestigator && !framing) ? { label: t("staff.evidence.add"), topic: "elements", intent: "add" } : null,
  }
  const pendingNotes = notes.filter((n) => n.status === "proposed").length
  const notesStep: Step = {
    topic: "notes", done: notes.some((n) => n.status === "accepted"), started: notes.length > 0, count: notes.length, pending: pendingNotes,
    state: notes.length ? t("staff.overview.notesState", { count: notes.length }) : t("staff.overview.noNotes"), who: null,
    next: pendingNotes > 0 && canDecideContrib ? { label: t("staff.overview.decide", { count: pendingNotes }), topic: "notes" }
      : notes.length === 0 && can("cases:contribute") && status !== "published" && status !== "closed" ? { label: t("staff.notes.propose"), topic: "notes", intent: "add" } : null,
  }
  const verdictState = published && !open ? "published" : open?.status ?? null
  const verdictStep: Step = {
    topic: "verdict", done: verdictState === "submitted" || verdictState === "published", started: !!verdictState,
    state: verdictState ? t(`staff.verdict.status.${verdictState}`) : has("cases:review") ? t("staff.overview.notWritten") : t("staff.overview.hidden"), count: null, pending: 0,
    who: has("cases:review") ? (open?.drafted_by ?? published?.validated_by ?? null) : null,
    next: can("cases:review") && isInvestigator && status === "investigating" && framing
      ? (!open ? { label: t("staff.verdict.write"), topic: "verdict", intent: "edit", primary: !!accepted }
        : open.status === "draft" ? { label: orientationDone(open.orientation) ? t("staff.verdict.submit") : t("staff.overview.finishDraft"), topic: "verdict", primary: orientationDone(open.orientation) } : null)
      : null,
  }
  const reviewStep: Step = {
    topic: "review", done: approved, started: reviews.length > 0, count: reviews.length, pending: 0, who: reviews.length ? reviews[reviews.length - 1].reviewer : null,
    state: reviews.length ? t(`staff.reviews.decisions.${reviews[reviews.length - 1].decision}`) : t("staff.overview.noReview"),
    next: can("cases:review") && status === "reviewing" && open?.status === "submitted" && !author ? { label: t("staff.reviews.write"), topic: "review", primary: true } : null,
  }
  const validationStep: Step = {
    topic: "validation", done: status === "published", started: status === "published", count: null, pending: 0, who: published?.validated_by ?? null,
    state: status === "published" ? t("staff.overview.validated") : status === "reviewing" && approved ? t("staff.overview.ready") : t("staff.overview.waiting"),
    next: can("cases:decide") && status === "reviewing" && approved && !author ? { label: t("staff.validation.action"), topic: "validation", primary: true } : null,
  }
  void locale; void valueLabel
  return [framingStep, elementsStep, notesStep, verdictStep, ...(has("cases:review") ? [reviewStep] : []), ...(has("cases:decide") ? [validationStep] : [])]
}

export function Overview({ ctx, steps, go }: { ctx: Ctx; steps: Step[]; go: (t: Topic, i?: Intent) => void }) {
  const { t, locale } = useI18n()
  const { can } = useSession()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{valueLabel(t, locale, "caseStatus", ctx.kase.status)}</Badge>
          <span className="text-sm text-muted-foreground">
            {ctx.isInvestigator ? t("staff.overview.youInvestigate") : ctx.kase.investigator_id ? t("staff.overview.investigator", { who: ctx.kase.assigned_to ?? ctx.kase.investigator_id }) : t("staff.overview.noInvestigator")}
          </span>
        </div>
        {can("factcheck:ai_request") && <AiRequestButton ctx={ctx} />}
      </div>
      <ol className="flex flex-col divide-y rounded-lg border">
        {steps.map((s) => {
          const Icon = s.done ? CheckCircle2Icon : s.started ? CircleDotIcon : CircleDashedIcon
          return (
            <li key={s.topic} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
              <Icon className={cn("size-4 shrink-0", s.done ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
              <button type="button" onClick={() => go(s.topic)} className="flex min-w-0 flex-1 basis-40 flex-col items-start rounded-sm text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <span className="text-sm font-medium">{t(`staff.nav.${s.topic}`)}</span>
                <span className="text-xs text-muted-foreground">{s.state}{s.who ? ` ${t("staff.overview.by", { who: s.who })}` : ""}</span>
              </button>
              {s.pending > 0 && <Badge variant="secondary">{t("staff.nav.pending", { count: s.pending })}</Badge>}
              {s.next && <Button size="sm" variant={s.next.primary ? "default" : "outline"} onClick={() => go(s.next!.topic, s.next!.intent)}>{s.next.label}</Button>}
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-muted-foreground">{t("staff.overview.hint")}</p>
    </div>
  )
}
