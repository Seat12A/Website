/* Verdict (draft form, submission), reviews, validation and the automatic investigation of the instruction tab. */
import * as React from "react"
import { toast } from "sonner"
import { BotIcon, CheckCheckIcon, SendIcon } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Separator } from "@/components/ui/separator"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { languageName, valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { BusyButton, ExtLink, Section, Term, useAction, useIsMe, WithWhy } from "./shared"
import {
  fromVerdict, ORIENTATION_TESTS, orientationDone, OrientationFields, toPayload, VerdictFields, verdictErrors, type VerdictForm, type VerdictOut,
} from "./verdict-form"
import type { Ctx, Review } from "./instruction-types"

/* ---------- Verdict ---------- */

export function VerdictSection({ ctx, defaultEditing = false }: { ctx: Ctx; defaultEditing?: boolean }) {
  const { t, f } = useI18n()
  const { can, has } = useSession()
  const { busy, run } = useAction()
  const [editing, setEditing] = React.useState(defaultEditing)
  const { open, published } = ctx.verdict
  const investigating = ctx.kase.status === "investigating"
  const isDraft = !open || open.status === "draft"
  const writeWhy = !investigating ? t("staff.verdict.whyNotInvestigating") : !ctx.isInvestigator ? t("staff.verdict.whyNotInvestigator") : !ctx.instruction.framing ? t("staff.verdict.whyNoFraming") : null
  const canWrite = can("cases:review") && isDraft
  const submitWhy = writeWhy ?? (open && !orientationDone(open.orientation) ? t("staff.verdict.whyTests") : null)
  const sufficient = evidenceSufficient(ctx)

  const submit = async () => {
    if (await run(() => call("POST", `/v1/cases/${ctx.caseId}/verdict/submit`, {}), { success: t("staff.verdict.submitted") })) ctx.changed()
  }

  return (
    <Section title={t("staff.verdict.title")} description={t("staff.verdict.description")}
      actions={canWrite && !editing ? (
        <>
          <WithWhy why={writeWhy}><Button variant="outline" size="sm" onClick={() => setEditing(true)}>{open ? t("staff.verdict.edit") : t("staff.verdict.write")}</Button></WithWhy>
          {open && (
            <WithWhy why={submitWhy}>
              <BusyButton size="sm" busy={busy} onClick={submit}><SendIcon data-icon="inline-start" />{t("staff.verdict.submit")}</BusyButton>
            </WithWhy>
          )}
        </>
      ) : undefined}>
      {editing ? <DraftForm ctx={ctx} initial={open ?? null} onDone={() => setEditing(false)} /> : (
        <>
          {open ? <VerdictSummary v={open} who={has("cases:review") ? open.drafted_by : null} />
            : has("cases:review") ? <p className="text-sm text-muted-foreground">{t("staff.verdict.noDraft")}</p>
            : <p className="text-sm text-muted-foreground">{t("staff.verdict.hidden")}</p>}
          {open?.status === "draft" && canWrite && ["true", "false"].includes(open.veracity) && !sufficient && (
            <Alert><AlertTitle>{t("staff.verdict.insufficientTitle")}</AlertTitle><AlertDescription>{t("staff.verdict.insufficientDescription")}</AlertDescription></Alert>
          )}
        </>
      )}
      {published && !editing && (
        <>
          <Separator />
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-medium">{t("staff.verdict.publishedTitle", { version: published.version, date: f.date(published.published_at) })}</h4>
            <VerdictSummary v={published} who={has("cases:review") ? published.validated_by : null} validated />
          </div>
        </>
      )}
    </Section>
  )
}

/** True verdicts need one accepted primary source or two accepted independent origins (docs/tower/cases.md). */
function evidenceSufficient(ctx: Ctx) {
  const accepted = ctx.instruction.evidence.filter((e) => e.status === "accepted")
  return accepted.some((e) => e.source_rank === "primary") || new Set(accepted.map((e) => e.origin)).size >= 2
}

export function VerdictSummary({ v, who, validated }: { v: VerdictOut; who?: string | null; validated?: boolean }) {
  const { t, f, locale } = useI18n()
  const done = ORIENTATION_TESTS.filter((k) => v.orientation?.[k]).length
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <VerdictBadge veracity={v.veracity} />
        <Badge variant="outline">{valueLabel(t, locale, "contextNeed", v.context_need)}</Badge>
        {v.context_types.map((c) => <Badge key={c} variant="secondary">{valueLabel(t, locale, "contextTypes", c)}</Badge>)}
        {!validated && <Badge variant={v.status === "submitted" ? "default" : "outline"}>{t(`staff.verdict.status.${v.status}`)}</Badge>}
      </div>
      <dl className="flex flex-col gap-4">
        <Term label={t("staff.verdict.note")}>{v.note}</Term>
        <div className="grid gap-4 sm:grid-cols-2">
          <Term label={t("staff.verdict.certainty")}>{t(`staff.verdict.certainties.${v.certainty}`)}</Term>
          <Term label={t("staff.verdict.noteLang")}>{languageName(locale, v.note_lang)}</Term>
        </div>
        <Term label={t("staff.verdict.wouldChange")}>{v.would_change}</Term>
        {v.links.length > 0 && <Term label={t("staff.verdict.links")}><span className="flex flex-col gap-1">{v.links.map((l) => <ExtLink key={l} url={l} />)}</span></Term>}
        {v.fact_sheet && <Term label={t("staff.verdict.factSheet")}>{v.fact_sheet}</Term>}
      </dl>
      <p className="text-xs text-muted-foreground">
        {!validated && t("staff.verdict.orientationCount", { done, total: ORIENTATION_TESTS.length })}
        {!validated && " "}
        {who ? t(validated ? "staff.verdict.validatedBy" : "staff.verdict.draftedBy", { who }) : ""}
        {v.submitted_at && !validated ? ` ${t("staff.verdict.submittedOn", { date: f.dateTime(v.submitted_at) })}` : ""}
      </p>
    </div>
  )
}

function DraftForm({ ctx, initial, onDone }: { ctx: Ctx; initial: VerdictOut | null; onDone: () => void }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [form, setForm] = React.useState<VerdictForm>(() => fromVerdict(initial))
  const [touched, setTouched] = React.useState(false)
  const errors = touched ? verdictErrors(form) : {}
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(verdictErrors(form)).length) return
    const r = await run(() => call("PUT", `/v1/cases/${ctx.caseId}/verdict`, toPayload(form)), { success: t("staff.verdict.saved") })
    if (r) { onDone(); ctx.changed() }
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-6" noValidate>
      <VerdictFields form={form} onChange={setForm} errors={errors} idPrefix="draft" />
      <div className="flex flex-wrap gap-2">
        <BusyButton type="submit" busy={busy}>{t("staff.verdict.save")}</BusyButton>
        <Button type="button" variant="outline" onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </form>
  )
}

/** The submitted verdict, shown where it is read before acting on it (review and validation), in a light tint. */
function VerdictToReview({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n()
  const { has } = useSession()
  const { open } = ctx.verdict
  if (!open || open.status !== "submitted") return null
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4">
      <h4 className="text-sm font-medium">{t("staff.reviews.toReview")}</h4>
      <VerdictSummary v={open} who={has("cases:review") ? open.drafted_by : null} />
    </div>
  )
}

/* ---------- Reviews ---------- */

export function ReviewsSection({ ctx }: { ctx: Ctx }) {
  const { t, f } = useI18n()
  const { can } = useSession()
  const isMe = useIsMe()
  const reviews = ctx.verdict.reviews ?? []
  const { open } = ctx.verdict
  const reviewing = ctx.kase.status === "reviewing" && open?.status === "submitted"
  const authorWhy = isMe(open?.drafted_by) ? t("staff.reviews.whyAuthor") : null
  const [writing, setWriting] = React.useState(false)
  return (
    <Section title={t("staff.reviews.title")} description={t("staff.reviews.description")}
      actions={can("cases:review") && reviewing && !writing ? <WithWhy why={authorWhy}><Button size="sm" onClick={() => setWriting(true)}>{t("staff.reviews.write")}</Button></WithWhy> : undefined}>
      {reviewing && <VerdictToReview ctx={ctx} />}
      {reviewing && ctx.verdict.premortem_suggested && (
        <Alert><AlertTitle>{t("staff.reviews.premortemTitle")}</AlertTitle><AlertDescription>{t("staff.reviews.premortemDescription")}</AlertDescription></Alert>
      )}
      {writing && <ReviewForm ctx={ctx} onDone={() => setWriting(false)} />}
      {reviews.length ? (
        <ul className="flex flex-col divide-y">
          {reviews.map((r, i) => <ReviewItem key={i} r={r} f={f} />)}
        </ul>
      ) : !writing && <p className="text-sm text-muted-foreground">{reviewing ? t("staff.reviews.noneYet") : t("staff.reviews.none")}</p>}
    </Section>
  )
}

function ReviewItem({ r, f }: { r: Review; f: ReturnType<typeof useI18n>["f"] }) {
  const { t } = useI18n()
  const checked = ORIENTATION_TESTS.filter((k) => r.orientation?.[k]).length
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant={r.decision === "approve" ? "secondary" : "outline"}>{t(`staff.reviews.decisions.${r.decision}`)}</Badge>
        <span className="font-medium">{r.reviewer}</span>
        <span className="text-xs text-muted-foreground" title={f.dateTime(r.created_at)}>{f.relative(r.created_at)}</span>
        <span className="text-xs text-muted-foreground">{t("staff.verdict.orientationCount", { done: checked, total: ORIENTATION_TESTS.length })}</span>
      </div>
      <dl className="flex flex-col gap-3">
        <Term label={t("staff.reviews.bestObjection")}>{r.best_objection}</Term>
        {r.objection_answer && <Term label={t("staff.reviews.objectionAnswer")}>{r.objection_answer}</Term>}
        {r.comment && <Term label={t("staff.reviews.comment")}>{r.comment}</Term>}
        {r.premortem && <Term label={t("staff.reviews.premortem")}>{r.premortem}</Term>}
      </dl>
    </li>
  )
}

function ReviewForm({ ctx, onDone }: { ctx: Ctx; onDone: () => void }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [v, setV] = React.useState({ decision: "approve", best_objection: "", objection_answer: "", comment: "", premortem: "", orientation: {} as Record<string, boolean> })
  const [touched, setTouched] = React.useState(false)
  const approve = v.decision === "approve"
  const bad = {
    best_objection: !v.best_objection.trim(),
    objection_answer: approve && !v.objection_answer.trim(),
    comment: !approve && !v.comment.trim(),
    orientation: approve && !orientationDone(v.orientation),
  }
  const show = (k: keyof typeof bad) => touched && bad[k]
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (Object.values(bad).some(Boolean)) return
    const r = await run(() => call("POST", `/v1/cases/${ctx.caseId}/reviews`, {
      decision: v.decision, best_objection: v.best_objection.trim(), objection_answer: v.objection_answer.trim() || null,
      orientation: v.orientation, premortem: v.premortem.trim() || null, comment: v.comment.trim() || null,
    }), { success: approve ? t("staff.reviews.approved") : t("staff.reviews.changesRequested") })
    if (r) { onDone(); ctx.changed() }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-6 rounded-lg border p-4" noValidate>
      <FieldGroup>
        <Field>
          <FieldLabel>{t("staff.reviews.decision")}</FieldLabel>
          <ToggleGroup type="single" variant="outline" spacing={0} value={v.decision} onValueChange={(x) => x && setV({ ...v, decision: x })} aria-label={t("staff.reviews.decision")}>
            <ToggleGroupItem value="approve">{t("staff.reviews.decisions.approve")}</ToggleGroupItem>
            <ToggleGroupItem value="request_changes">{t("staff.reviews.decisions.request_changes")}</ToggleGroupItem>
          </ToggleGroup>
          <FieldDescription>{t(approve ? "staff.reviews.approveHelp" : "staff.reviews.changesHelp")}</FieldDescription>
        </Field>
        <Field data-invalid={show("best_objection") || undefined}>
          <FieldLabel htmlFor="rev-objection">{t("staff.reviews.bestObjection")}</FieldLabel>
          <Textarea id="rev-objection" rows={3} maxLength={4000} value={v.best_objection} onChange={(e) => setV({ ...v, best_objection: e.target.value })} aria-invalid={show("best_objection") || undefined} />
          <FieldDescription>{t("staff.reviews.bestObjectionHelp")}</FieldDescription>
          {show("best_objection") && <FieldError>{t("staff.common.required")}</FieldError>}
        </Field>
        {approve ? (
          <Field data-invalid={show("objection_answer") || undefined}>
            <FieldLabel htmlFor="rev-answer">{t("staff.reviews.objectionAnswer")}</FieldLabel>
            <Textarea id="rev-answer" rows={3} maxLength={4000} value={v.objection_answer} onChange={(e) => setV({ ...v, objection_answer: e.target.value })} aria-invalid={show("objection_answer") || undefined} />
            <FieldDescription>{t("staff.reviews.objectionAnswerHelp")}</FieldDescription>
            {show("objection_answer") && <FieldError>{t("staff.common.required")}</FieldError>}
          </Field>
        ) : (
          <Field data-invalid={show("comment") || undefined}>
            <FieldLabel htmlFor="rev-comment">{t("staff.reviews.comment")}</FieldLabel>
            <Textarea id="rev-comment" rows={3} maxLength={4000} value={v.comment} onChange={(e) => setV({ ...v, comment: e.target.value })} aria-invalid={show("comment") || undefined} />
            <FieldDescription>{t("staff.reviews.commentHelp")}</FieldDescription>
            {show("comment") && <FieldError>{t("staff.common.required")}</FieldError>}
          </Field>
        )}
        <div className="flex flex-col gap-2">
          <OrientationFields value={v.orientation} onChange={(o) => setV({ ...v, orientation: o })} idPrefix="review" legend={t("staff.reviews.orientation")} help={t(approve ? "staff.reviews.orientationHelpApprove" : "staff.reviews.orientationHelp")} />
          {show("orientation") && <p className="text-sm text-destructive">{t("staff.reviews.orientationError")}</p>}
        </div>
        {ctx.verdict.premortem_suggested && (
          <Field>
            <FieldLabel htmlFor="rev-premortem">{t("staff.reviews.premortem")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
            <Textarea id="rev-premortem" rows={3} maxLength={4000} value={v.premortem} onChange={(e) => setV({ ...v, premortem: e.target.value })} />
            <FieldDescription>{t("staff.reviews.premortemHelp")}</FieldDescription>
          </Field>
        )}
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <BusyButton type="submit" busy={busy}>{approve ? t("staff.reviews.submitApprove") : t("staff.reviews.submitChanges")}</BusyButton>
        <Button type="button" variant="outline" onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </form>
  )
}

/* ---------- Validation ---------- */

export function ValidationSection({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n()
  const { can } = useSession()
  const isMe = useIsMe()
  const { busy, run } = useAction()
  const [reason, setReason] = React.useState("")
  const [openDialog, setOpenDialog] = React.useState(false)
  const { open } = ctx.verdict
  const approved = (ctx.verdict.reviews ?? []).some((r) => r.decision === "approve")
  const why = ctx.kase.status !== "reviewing" ? t("staff.validation.whyNotReviewing") : isMe(open?.drafted_by) ? t("staff.validation.whyAuthor") : !approved ? t("staff.validation.whyNoApproval") : null
  const confirm = async (e: React.MouseEvent) => {
    e.preventDefault()
    const r = await run(() => call("POST", `/v1/cases/${ctx.caseId}/validate`, { reason: reason.trim() || null }), { success: t("staff.validation.done") })
    if (r) { setOpenDialog(false); setReason(""); ctx.changed() }
  }
  return (
    <Section title={t("staff.validation.title")} description={t("staff.validation.description")}
      actions={can("cases:decide") ? (
        why ? (
          <WithWhy why={why}><Button size="sm"><CheckCheckIcon data-icon="inline-start" />{t("staff.validation.action")}</Button></WithWhy>
        ) : (
          <AlertDialog open={openDialog} onOpenChange={setOpenDialog}>
            <AlertDialogTrigger asChild><Button size="sm"><CheckCheckIcon data-icon="inline-start" />{t("staff.validation.action")}</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("staff.validation.confirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>{t("staff.validation.confirmDescription")}</AlertDialogDescription>
              </AlertDialogHeader>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="validate-reason">{t("staff.validation.reason")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
                  <Textarea id="validate-reason" rows={2} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              </FieldGroup>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={confirm} disabled={busy}>{t("staff.validation.confirm")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )
      ) : undefined}>
      <p className="text-sm text-muted-foreground">{t("staff.validation.rule")}</p>
      {ctx.kase.status === "reviewing" && <VerdictToReview ctx={ctx} />}
    </Section>
  )
}

/* ---------- Automatic investigation (a button of the overview header) ---------- */

export function AiRequestButton({ ctx }: { ctx: Ctx }) {
  const { t } = useI18n()
  const { can } = useSession()
  const { busy, run } = useAction()
  const open = ["requested", "investigating"].includes(ctx.kase.status)
  const why = !can("factcheck:ai_request") ? t("staff.ai.whyPermission") : !open ? t("staff.ai.whyClosed") : null
  const ask = async () => {
    const r = await run(() => call<{ job_id: string | null; duplicate: boolean }>("POST", `/v1/cases/${ctx.caseId}/ai-request`, {}))
    if (!r) return
    if (r.data.duplicate) toast.info(t("staff.ai.duplicate")); else toast.success(t("staff.ai.queued"))
    ctx.changed()
  }
  return (
    <WithWhy why={why}>
      <BusyButton variant="outline" size="sm" busy={busy} onClick={ask}><BotIcon data-icon="inline-start" />{t("staff.ai.action")}</BusyButton>
    </WithWhy>
  )
}
