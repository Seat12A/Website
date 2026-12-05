import * as React from "react"
import { CheckIcon, PlusIcon, XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { BusyButton, ExtLink, ReasonDialog, Section, useAction, WithWhy } from "./shared"
import type { Contribution, Ctx, Evidence } from "./instruction-types"

const SIDES = ["refutes", "supports"] as const
const RANKS = ["primary", "official", "press", "other"] as const

export function statusBadge(t: (k: string) => string, status: string) {
  const variant = status === "accepted" ? "secondary" : status === "rejected" ? "destructive" : "outline"
  return <Badge variant={variant}>{t(`staff.contribution.status.${status}`)}</Badge>
}

/** Accept / reject buttons of a proposed contribution (the investigator or cases:decide). */
export function DecisionButtons({ ctx, kind, item }: { ctx: Ctx; kind: "evidence" | "notes"; item: Contribution }) {
  const { t } = useI18n()
  const { can } = useSession()
  const { busy, run } = useAction()
  const [rejecting, setRejecting] = React.useState(false)
  if (item.status !== "proposed" || !(ctx.isInvestigator || can("cases:decide"))) return null
  const url = `/v1/cases/${ctx.caseId}/${kind}/${item.id}/decision`
  const accept = async () => { if (await run(() => call("POST", url, { accept: true }), { success: t("staff.contribution.accepted") })) ctx.changed() }
  return (
    <div className="flex flex-wrap gap-2">
      <BusyButton variant="outline" size="sm" busy={busy} onClick={accept}><CheckIcon data-icon="inline-start" />{t("staff.contribution.accept")}</BusyButton>
      <Button variant="outline" size="sm" onClick={() => setRejecting(true)}><XIcon data-icon="inline-start" />{t("staff.contribution.reject")}</Button>
      <ReasonDialog open={rejecting} onOpenChange={setRejecting} title={t("staff.contribution.rejectTitle")} description={t("staff.contribution.rejectDescription")}
        confirmLabel={t("staff.contribution.reject")} destructive
        onConfirm={async (reason) => {
          const r = await run(() => call("POST", url, { accept: false, reason }), { success: t("staff.contribution.rejected") })
          if (r) ctx.changed()
          return !!r
        }} />
    </div>
  )
}

export function Decision({ item }: { item: Contribution }) {
  const { t, f } = useI18n()
  if (!item.decided_at && !item.decision_reason) return null
  return (
    <p className="text-xs text-muted-foreground">
      {item.decided_by ? t("staff.contribution.decidedBy", { who: item.decided_by, date: f.dateTime(item.decided_at) }) : t("staff.contribution.decidedOn", { date: f.dateTime(item.decided_at) })}
      {item.decision_reason ? ` ${item.decision_reason}` : ""}
    </p>
  )
}

/* A compact row: the summary on two lines and the weighing in badges. The full item opens in a Sheet. */
function EvidenceRow({ e, onOpen }: { e: Evidence; onOpen: () => void }) {
  const { t } = useI18n()
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full flex-col gap-1.5 rounded-lg px-2 py-2.5 text-start outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex items-start justify-between gap-3">
          <span className="line-clamp-2 min-w-0 text-sm text-pretty">{e.summary}</span>
          {statusBadge(t, e.status)}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Badge variant="outline">{t(`staff.evidence.ranks.${e.source_rank}`)}</Badge>
          <span className="truncate">{e.origin}</span>
          {e.ai_assisted && <Badge variant="outline">{t("staff.contribution.aiAssisted")}</Badge>}
          {e.mine && <Badge variant="outline">{t("staff.contribution.mine")}</Badge>}
        </span>
      </button>
    </li>
  )
}

function EvidenceSheet({ ctx, e, onClose }: { ctx: Ctx; e: Evidence | null; onClose: () => void }) {
  const { t, f } = useI18n()
  return (
    <Sheet open={!!e} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {e && (
          <>
            <SheetHeader>
              <SheetTitle>{t(`staff.evidence.sides.${e.side}`)}</SheetTitle>
              <SheetDescription>{t(`staff.evidence.sidesHelp.${e.side}`)}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-4 px-4 pb-4">
              <div className="flex items-start justify-between gap-3"><p className="min-w-0 text-sm text-pretty">{e.summary}</p>{statusBadge(t, e.status)}</div>
              {e.quote && <blockquote className="border-s-2 ps-3 text-sm text-muted-foreground text-pretty">{e.quote}</blockquote>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <ExtLink url={e.url} className="inline-flex max-w-64 items-center gap-1 text-xs text-primary underline-offset-4 hover:underline" />
                <span>{t(`staff.evidence.ranks.${e.source_rank}`)}</span>
                {e.source_date && <span>{f.date(e.source_date)}</span>}
                <span>{t("staff.evidence.origin", { origin: e.origin })}</span>
                {e.contributed_by && <span>{t("staff.contribution.by", { who: e.contributed_by })}</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{e.competent ? t("staff.evidence.competent") : t("staff.evidence.notCompetent")}</Badge>
                {e.stakeholder && <Badge variant="outline">{t("staff.evidence.stakeholder")}</Badge>}
                <Badge variant="outline">{e.discriminating ? t("staff.evidence.discriminating") : t("staff.evidence.notDiscriminating")}</Badge>
                {e.ai_assisted && <Badge variant="outline">{t("staff.contribution.aiAssisted")}</Badge>}
                {e.mine && <Badge variant="outline">{t("staff.contribution.mine")}</Badge>}
              </div>
              {e.conflict_of_interest && <p className="text-sm text-muted-foreground">{t("staff.contribution.conflict", { text: e.conflict_of_interest })}</p>}
              <Decision item={e} />
              <DecisionButtons ctx={{ ...ctx, changed: () => { onClose(); ctx.changed() } }} kind="evidence" item={e} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

export function EvidenceSection({ ctx, defaultOpen = false }: { ctx: Ctx; defaultOpen?: boolean }) {
  const { t } = useI18n()
  const { can } = useSession()
  const [shown, setShown] = React.useState<string | null>(null)
  const open = ["requested", "investigating"].includes(ctx.kase.status)
  const canAdd = can("cases:contribute") || ctx.isInvestigator
  const why = !open ? t("staff.evidence.whyClosed") : ctx.isInvestigator && !ctx.instruction.framing ? t("staff.evidence.whyNoFraming") : null
  const items = ctx.instruction.evidence
  const current = items.find((e) => e.id === shown) ?? null
  return (
    <Section title={t("staff.evidence.title")} description={t("staff.evidence.description")}
      actions={canAdd ? <WithWhy why={why}><AddEvidence ctx={ctx} defaultOpen={defaultOpen} /></WithWhy> : undefined}>
      <div className="grid gap-x-8 gap-y-6 @lg/step:grid-cols-2">
        {SIDES.map((side) => {
          const list = items.filter((e) => e.side === side)
          return (
            <div key={side} className="flex min-w-0 flex-col gap-1">
              <h4 className="text-sm font-medium">{t(`staff.evidence.sides.${side}`)}<span className="ms-2 font-normal text-muted-foreground tabular-nums">{list.length}</span></h4>
              <p className="text-xs text-muted-foreground">{t(`staff.evidence.sidesHelp.${side}`)}</p>
              {list.length ? <ul className="-mx-2 mt-1 flex flex-col">{list.map((e) => <EvidenceRow key={e.id} e={e} onOpen={() => setShown(e.id)} />)}</ul>
                : <p className="py-2 text-sm text-muted-foreground">{t("staff.evidence.none")}</p>}
            </div>
          )
        })}
      </div>
      <EvidenceSheet ctx={ctx} e={current} onClose={() => setShown(null)} />
    </Section>
  )
}

function AddEvidence({ ctx, disabled, defaultOpen }: { ctx: Ctx; disabled?: boolean; defaultOpen?: boolean }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [open, setOpen] = React.useState(!!defaultOpen)
  const blank = { side: "refutes", source_rank: "primary", summary: "", url: "", quote: "", origin: "", source_date: "", competent: true, stakeholder: false, discriminating: true, ai_assisted: false, conflict_of_interest: "" }
  const [v, setV] = React.useState(blank)
  const [touched, setTouched] = React.useState(false)
  React.useEffect(() => { if (open) { setV(blank); setTouched(false) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const urlOk = !v.url.trim() || /^https?:\/\//i.test(v.url.trim())
  const bad = { summary: !v.summary.trim(), url: !urlOk }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (bad.summary || bad.url) return
    const r = await run(() => call("POST", `/v1/cases/${ctx.caseId}/evidence`, {
      side: v.side, summary: v.summary.trim(), source_rank: v.source_rank, url: v.url.trim() || null, quote: v.quote.trim() || null,
      origin: v.origin.trim() || null, competent: v.competent, stakeholder: v.stakeholder, discriminating: v.discriminating,
      source_date: v.source_date || null, ai_assisted: v.ai_assisted, conflict_of_interest: v.conflict_of_interest.trim() || null,
    }), { success: ctx.isInvestigator ? t("staff.evidence.added") : t("staff.evidence.proposed") })
    if (r) { setOpen(false); ctx.changed() }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm" disabled={disabled}><PlusIcon data-icon="inline-start" />{t("staff.evidence.add")}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} className="contents" noValidate>
          <DialogHeader>
            <DialogTitle>{t("staff.evidence.add")}</DialogTitle>
            <DialogDescription>{ctx.isInvestigator ? t("staff.evidence.addInvestigator") : t("staff.evidence.addContributor")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel>{t("staff.evidence.side")}</FieldLabel>
              <ToggleGroup type="single" variant="outline" spacing={0} value={v.side} onValueChange={(x) => x && setV({ ...v, side: x })} aria-label={t("staff.evidence.side")}>
                {SIDES.map((s) => <ToggleGroupItem key={s} value={s}>{t(`staff.evidence.sides.${s}`)}</ToggleGroupItem>)}
              </ToggleGroup>
              <FieldDescription>{t(`staff.evidence.sidesHelp.${v.side}`)}</FieldDescription>
            </Field>
            <Field data-invalid={(touched && bad.summary) || undefined}>
              <FieldLabel htmlFor="ev-summary">{t("staff.evidence.summary")}</FieldLabel>
              <Textarea id="ev-summary" rows={3} maxLength={4000} value={v.summary} onChange={(e) => setV({ ...v, summary: e.target.value })} aria-invalid={(touched && bad.summary) || undefined} />
              {touched && bad.summary && <FieldError>{t("staff.common.required")}</FieldError>}
            </Field>
            <Field data-invalid={(touched && bad.url) || undefined}>
              <FieldLabel htmlFor="ev-url">{t("staff.evidence.url")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Input id="ev-url" type="url" inputMode="url" placeholder="https://" value={v.url} onChange={(e) => setV({ ...v, url: e.target.value })} aria-invalid={(touched && bad.url) || undefined} />
              {touched && bad.url && <FieldError>{t("staff.common.urlInvalid")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="ev-quote">{t("staff.evidence.quote")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Textarea id="ev-quote" rows={2} maxLength={4000} value={v.quote} onChange={(e) => setV({ ...v, quote: e.target.value })} />
            </Field>
            <FieldSet>
              <FieldLegend variant="label">{t("staff.evidence.weighing")}</FieldLegend>
              <FieldDescription>{t("staff.evidence.weighingHelp")}</FieldDescription>
              <Field>
                <FieldLabel>{t("staff.evidence.rank")}</FieldLabel>
                <ToggleGroup type="single" variant="outline" spacing={0} value={v.source_rank} onValueChange={(x) => x && setV({ ...v, source_rank: x })} aria-label={t("staff.evidence.rank")} className="flex-wrap">
                  {RANKS.map((r) => <ToggleGroupItem key={r} value={r}>{t(`staff.evidence.ranks.${r}`)}</ToggleGroupItem>)}
                </ToggleGroup>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="ev-origin">{t("staff.evidence.originField")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
                  <Input id="ev-origin" value={v.origin} maxLength={200} onChange={(e) => setV({ ...v, origin: e.target.value })} />
                  <FieldDescription>{t("staff.evidence.originHelp")}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="ev-date">{t("staff.evidence.sourceDate")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
                  <Input id="ev-date" type="date" value={v.source_date} onChange={(e) => setV({ ...v, source_date: e.target.value })} />
                </Field>
              </div>
              {([["competent", "competentHelp"], ["stakeholder", "stakeholderHelp"], ["discriminating", "discriminatingHelp"], ["ai_assisted", "aiAssistedHelp"]] as const).map(([k, help]) => (
                <Field key={k} orientation="horizontal">
                  <Checkbox id={`ev-${k}`} checked={v[k]} onCheckedChange={(on) => setV({ ...v, [k]: on === true })} />
                  <div className="flex flex-col gap-1">
                    <FieldLabel htmlFor={`ev-${k}`}>{t(`staff.evidence.flags.${k}`)}</FieldLabel>
                    <FieldDescription>{t(`staff.evidence.${help}`)}</FieldDescription>
                  </div>
                </Field>
              ))}
            </FieldSet>
            <Field>
              <FieldLabel htmlFor="ev-coi">{t("staff.evidence.conflict")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Textarea id="ev-coi" rows={2} maxLength={4000} value={v.conflict_of_interest} onChange={(e) => setV({ ...v, conflict_of_interest: e.target.value })} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <BusyButton type="submit" busy={busy}>{ctx.isInvestigator ? t("staff.evidence.submitInvestigator") : t("staff.evidence.submitContributor")}</BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
