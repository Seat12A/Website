/*
 * The steps of the instruction circuit (docs/tower/cases.md), in order: framing, elements, notes, verdict, review,
 * validation. Each step has a state, who did it, and the single next action the current person can take there. They
 * feed the vertical step list of the instruction tab (which is also its overview) and the "next step" callout.
 */
import { CheckCircle2Icon, CircleDashedIcon, CircleDotIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { cn } from "@/lib/utils"
import { orientationDone } from "./verdict-form"
import type { Ctx } from "./instruction-types"
import { useIsMe } from "./shared"

export type Topic = "framing" | "elements" | "notes" | "verdict" | "review" | "validation"
export type Intent = "edit" | "add"
export const TOPICS: Topic[] = ["framing", "elements", "notes", "verdict", "review", "validation"]

export interface Step {
  topic: Topic; done: boolean; started: boolean; state: string; count: number | null; pending: number
  who: string | null; next: { label: string; topic: Topic; intent?: Intent; primary?: boolean } | null
}

export function useSteps(ctx: Ctx): Step[] {
  const { t } = useI18n()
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
  return [framingStep, elementsStep, notesStep, verdictStep, ...(has("cases:review") ? [reviewStep] : []), ...(has("cases:decide") ? [validationStep] : [])]
}

/* The steps that belong to each phase of a fact-check: an action there comes before one left over from an earlier phase. */
const PHASE: Record<string, Topic[]> = {
  requested: ["elements", "notes"], investigating: ["framing", "elements", "verdict", "notes"], reviewing: ["review", "validation"],
}

/** The step that holds the person's next action: in the current phase first, then a primary one, in circuit order. */
export function nextStep(steps: Step[], status: string) {
  const phase = PHASE[status] ?? []
  const rank = (s: Step) => (phase.includes(s.topic) ? 0 : 2) + (s.next?.primary ? 0 : 1)
  return steps.filter((s) => s.next).sort((x, y) => rank(x) - rank(y))[0] ?? null
}

/** Where the tab opens: the person's next action, else the first step not done yet, else the last step. */
export const defaultStep = (steps: Step[], status: string): Topic =>
  (nextStep(steps, status) ?? steps.find((s) => !s.done) ?? steps[steps.length - 1]).topic

function StepIcon({ step }: { step: Step }) {
  const Icon = step.done ? CheckCircle2Icon : step.started ? CircleDotIcon : CircleDashedIcon
  return <Icon className={step.done ? "text-primary" : "text-muted-foreground"} aria-hidden="true" />
}

function stateLine(t: ReturnType<typeof useI18n>["t"], s: Step) {
  return s.who ? `${s.state} ${t("staff.overview.by", { who: s.who })}` : s.state
}

/** The vertical list of steps: icon of the state, name, state on one line, "À vous" or the count to decide. */
export function StepList({ steps, current, mine, onSelect }: { steps: Step[]; current: Topic; mine: Topic | null; onSelect: (t: Topic) => void }) {
  const { t } = useI18n()
  return (
    <nav aria-label={t("staff.nav.label")}>
      <ol className="flex flex-col gap-0.5">
        {steps.map((s) => {
          const active = s.topic === current
          return (
            <li key={s.topic}>
              <Item asChild size="xs" variant={active ? "muted" : "default"} className={cn("cursor-pointer flex-nowrap text-start", !active && "hover:bg-muted/50")}>
                <button type="button" aria-current={active ? "step" : undefined} onClick={() => onSelect(s.topic)}>
                  <ItemMedia variant="icon"><StepIcon step={s} /></ItemMedia>
                  <ItemContent className="min-w-0 gap-0">
                    <ItemTitle>{t(`staff.nav.${s.topic}`)}</ItemTitle>
                    <ItemDescription className="truncate text-xs" title={stateLine(t, s)}>{stateLine(t, s)}</ItemDescription>
                  </ItemContent>
                  {s.topic === mine ? (
                    <ItemActions><Badge>{t("staff.steps.yourTurn")}</Badge></ItemActions>
                  ) : s.pending > 0 ? (
                    <ItemActions><Badge variant="secondary" aria-label={t("staff.nav.pending", { count: s.pending })} className="tabular-nums">{s.pending}</Badge></ItemActions>
                  ) : null}
                </button>
              </Item>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** The same steps in a Select, for narrow panes. */
export function StepSelect({ steps, current, mine, onSelect }: { steps: Step[]; current: Topic; mine: Topic | null; onSelect: (t: Topic) => void }) {
  const { t } = useI18n()
  return (
    <Select value={current} onValueChange={(v) => onSelect(v as Topic)}>
      <SelectTrigger className="w-full" aria-label={t("staff.nav.label")}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {steps.map((s) => (
            <SelectItem key={s.topic} value={s.topic}>
              <StepIcon step={s} />
              {t(`staff.nav.${s.topic}`)}
              <span className="text-muted-foreground">{s.topic === mine ? t("staff.steps.yourTurn") : s.state}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
