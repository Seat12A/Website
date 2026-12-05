import * as React from "react"
import { PencilIcon, PlusIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { BusyButton, Section, Term, useAction, WithWhy } from "./shared"
import type { Ctx, Framing } from "./instruction-types"

const MIN_HYPOTHESES = 2

export function FramingSection({ ctx, defaultEditing = false }: { ctx: Ctx; defaultEditing?: boolean }) {
  const { t, f } = useI18n()
  const { can } = useSession()
  const [editing, setEditing] = React.useState(defaultEditing)
  const framing = ctx.instruction.framing
  const investigating = ctx.kase.status === "investigating"
  const why = !investigating ? t("staff.framing.whyNotInvestigating") : !ctx.isInvestigator ? t("staff.framing.whyNotInvestigator") : null
  const canEdit = can("cases:review")

  return (
    <Section title={t("staff.framing.title")} description={t("staff.framing.description")}
      actions={canEdit && !editing ? (
        <WithWhy why={why}>
          <Button variant={framing ? "outline" : "default"} size="sm" onClick={() => setEditing(true)}>
            <PencilIcon data-icon="inline-start" />{framing ? t("staff.framing.edit") : t("staff.framing.write")}
          </Button>
        </WithWhy>
      ) : undefined}>
      {editing ? <FramingForm ctx={ctx} framing={framing} onDone={() => setEditing(false)} /> : framing ? (
        <div className="flex flex-col gap-4">
          <dl className="flex flex-col gap-4">
            <Term label={t("staff.framing.neutralClaim")}>{framing.neutral_claim}</Term>
            <div className="grid gap-4 sm:grid-cols-2">
              <Term label={t("staff.framing.trueIf")}>{framing.true_if}</Term>
              <Term label={t("staff.framing.falseIf")}>{framing.false_if}</Term>
            </div>
            <Term label={t("staff.framing.intuition")}>{framing.intuition}</Term>
            <Term label={t("staff.framing.hypotheses")}>
              {framing.hypotheses.length ? <ul className="flex list-disc flex-col gap-1 ps-5">{framing.hypotheses.map((h, i) => <li key={i}>{h}</li>)}</ul> : t("common.none")}
            </Term>
          </dl>
          <p className="text-xs text-muted-foreground">
            {t("staff.framing.meta", { who: framing.framed_by, date: f.dateTime(framing.updated_at), revisions: framing.revisions })}
            {" "}{framing.research_started_at ? t("staff.framing.researchStarted", { date: f.date(framing.research_started_at) }) : t("staff.framing.researchNotStarted")}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("staff.framing.empty")}</p>
      )}
    </Section>
  )
}

function FramingForm({ ctx, framing, onDone }: { ctx: Ctx; framing: Framing | null; onDone: () => void }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const started = !!framing?.research_started_at
  const [v, setV] = React.useState(() => ({
    neutral_claim: framing?.neutral_claim ?? "", true_if: framing?.true_if ?? "", false_if: framing?.false_if ?? "", intuition: framing?.intuition ?? "",
    hypotheses: framing?.hypotheses?.length ? framing.hypotheses : ["", ""], reason: "",
  }))
  const [touched, setTouched] = React.useState(false)
  const hypotheses = v.hypotheses.map((h) => h.trim()).filter(Boolean)
  const missing = {
    neutral_claim: !v.neutral_claim.trim(), true_if: !v.true_if.trim(), false_if: !v.false_if.trim(), intuition: !v.intuition.trim(),
    hypotheses: hypotheses.length < MIN_HYPOTHESES, reason: started && !v.reason.trim(),
  }
  const invalid = (k: keyof typeof missing) => touched && missing[k]
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (Object.values(missing).some(Boolean)) return
    const r = await run(() => call("PUT", `/v1/cases/${ctx.caseId}/framing`, {
      neutral_claim: v.neutral_claim.trim(), true_if: v.true_if.trim(), false_if: v.false_if.trim(), intuition: v.intuition.trim(),
      hypotheses, reason: started ? v.reason.trim() : null,
    }), { success: t("staff.framing.saved") })
    if (r) { onDone(); ctx.changed() }
  }
  const text = (key: "neutral_claim" | "true_if" | "false_if" | "intuition", label: string, help: string, rows = 3) => (
    <Field data-invalid={invalid(key) || undefined}>
      <FieldLabel htmlFor={`framing-${key}`}>{label}</FieldLabel>
      <Textarea id={`framing-${key}`} rows={rows} maxLength={4000} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} aria-invalid={invalid(key) || undefined} />
      <FieldDescription>{help}</FieldDescription>
      {invalid(key) && <FieldError>{t("staff.common.required")}</FieldError>}
    </Field>
  )
  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <FieldGroup>
        {text("neutral_claim", t("staff.framing.neutralClaim"), t("staff.framing.neutralClaimHelp"))}
        {text("true_if", t("staff.framing.trueIf"), t("staff.framing.trueIfHelp"))}
        {text("false_if", t("staff.framing.falseIf"), t("staff.framing.falseIfHelp"))}
        {text("intuition", t("staff.framing.intuition"), t("staff.framing.intuitionHelp"), 2)}
        <Field data-invalid={invalid("hypotheses") || undefined}>
          <FieldLabel htmlFor="framing-h-0">{t("staff.framing.hypotheses")}</FieldLabel>
          <div className="flex flex-col gap-2">
            {v.hypotheses.map((h, i) => (
              <div key={i} className="flex gap-2">
                <Input id={`framing-h-${i}`} value={h} maxLength={500} onChange={(e) => setV({ ...v, hypotheses: v.hypotheses.map((x, j) => (j === i ? e.target.value : x)) })} aria-invalid={invalid("hypotheses") || undefined} />
                {v.hypotheses.length > MIN_HYPOTHESES && (
                  <Button type="button" variant="ghost" size="icon" aria-label={t("staff.framing.removeHypothesis")} onClick={() => setV({ ...v, hypotheses: v.hypotheses.filter((_, j) => j !== i) })}><XIcon /></Button>
                )}
              </div>
            ))}
            {v.hypotheses.length < 12 && (
              <Button type="button" variant="ghost" size="sm" className="w-fit" onClick={() => setV({ ...v, hypotheses: [...v.hypotheses, ""] })}><PlusIcon data-icon="inline-start" />{t("staff.framing.addHypothesis")}</Button>
            )}
          </div>
          <FieldDescription>{t("staff.framing.hypothesesHelp", { count: MIN_HYPOTHESES })}</FieldDescription>
          {invalid("hypotheses") && <FieldError>{t("staff.framing.hypothesesError", { count: MIN_HYPOTHESES })}</FieldError>}
        </Field>
        {started && (
          <Field data-invalid={invalid("reason") || undefined}>
            <FieldLabel htmlFor="framing-reason">{t("staff.framing.reason")}</FieldLabel>
            <Textarea id="framing-reason" rows={2} maxLength={2000} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} aria-invalid={invalid("reason") || undefined} />
            <FieldDescription>{t("staff.framing.reasonHelp")}</FieldDescription>
            {invalid("reason") && <FieldError>{t("staff.common.reasonRequired")}</FieldError>}
          </Field>
        )}
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <BusyButton type="submit" busy={busy}>{t("staff.framing.save")}</BusyButton>
        <Button type="button" variant="outline" onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </form>
  )
}
