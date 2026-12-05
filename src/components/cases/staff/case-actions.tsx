/*
 * The staff actions menu of a fact-check (a complete DropdownMenu with its own icon trigger), rendered in the detail
 * toolbar when has('cases:read'). Groups what the person can do on this case: status transitions, queue adjustment,
 * X publication link, public correction, copying internal ids. Returns null when nothing is allowed.
 */
import * as React from "react"
import { toast } from "sonner"
import { MoreHorizontalIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { BusyButton, ReasonDialog, useAction, useLoad, type CaseOut } from "./shared"
import { emptyVerdict, fromVerdict, toPayload, VerdictFields, verdictErrors, type VerdictForm, type VerdictOut } from "./verdict-form"

type Pending = null | { kind: "transition"; to: string; reason: boolean } | { kind: "queue" } | { kind: "publish" } | { kind: "correction" }

const RISKS = ["none", "health", "safety", "elections", "disaster"] as const
const KINDS = ["clarification", "substantive", "verdict_change"] as const

export function CaseStaffActions({ caseId, onChanged }: { caseId: string; onChanged: () => void }) {
  const { t } = useI18n()
  const { me, can, has } = useSession()
  const { run } = useAction()
  const [dialog, setDialog] = React.useState<Pending>(null)
  const kase = useLoad(() => call<CaseOut>("GET", `/v1/cases/${caseId}`), [caseId])
  const c = kase.data
  if (!has("cases:read") || !c) return null

  const mine = !!me && c.investigator_id === me.id
  const transitions: { to: string; label: string; reason: boolean }[] = []
  if (c.status === "requested" && can("cases:review")) transitions.push({ to: "investigating", label: t("staff.actions.take"), reason: false })
  if (c.status === "investigating" && ((can("cases:review") && mine) || can("queue:manage"))) transitions.push({ to: "requested", label: t("staff.actions.giveBack"), reason: true })
  if (c.status === "reviewing" && can("cases:review")) transitions.push({ to: "investigating", label: t("staff.actions.sendBack"), reason: true })
  if ((c.status === "requested" && can("queue:manage")) || (["investigating", "reviewing"].includes(c.status) && can("cases:decide"))) transitions.push({ to: "closed", label: t("staff.actions.close"), reason: true })
  if (c.status === "closed" && can("queue:manage")) transitions.push({ to: "requested", label: t("staff.actions.reopen"), reason: true })
  const canQueue = can("queue:manage") && c.status === "requested"
  const canPublish = can("cases:publish") && c.status === "published"
  const canCorrect = can("cases:decide") && c.status === "published"
  const ids = [
    { label: t("staff.actions.copyId"), value: c.short_id },
    { label: t("staff.actions.copyFullId"), value: c.public_id },
    ...(c.discord_thread_id ? [{ label: t("staff.actions.copyThread"), value: c.discord_thread_id }] : []),
  ]
  const done = () => { onChanged(); kase.reload() }

  const transition = async (to: string, reason: string | null) => {
    const r = await run(() => call("POST", `/v1/cases/${caseId}/transitions`, { to, reason, expected_version: c.version }), { success: t(`staff.actions.done.${to === "requested" && c.status === "closed" ? "reopened" : to}`) })
    if (r) done()
    return !!r
  }
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); toast.success(t("common.copied")) } catch { toast.error(t("staff.actions.copyFailed")) }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t("staff.actions.menu")}><MoreHorizontalIcon /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          {transitions.length > 0 && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("staff.actions.status")}</DropdownMenuLabel>
              {transitions.map((x) => (
                <DropdownMenuItem key={`${x.to}-${x.label}`} onSelect={() => (x.reason ? setDialog({ kind: "transition", ...x }) : void transition(x.to, null))}>{x.label}</DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          )}
          {(canQueue || canPublish || canCorrect) && (
            <>
              {transitions.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuLabel>{t("staff.actions.manage")}</DropdownMenuLabel>
                {canQueue && <DropdownMenuItem onSelect={() => setDialog({ kind: "queue" })}>{t("staff.actions.queue")}</DropdownMenuItem>}
                {canPublish && <DropdownMenuItem onSelect={() => setDialog({ kind: "publish" })}>{c.published_url ? t("staff.actions.editPublish") : t("staff.actions.publish")}</DropdownMenuItem>}
                {canCorrect && <DropdownMenuItem onSelect={() => setDialog({ kind: "correction" })}>{t("staff.actions.correct")}</DropdownMenuItem>}
              </DropdownMenuGroup>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("staff.actions.ids")}</DropdownMenuLabel>
            {ids.map((x) => <DropdownMenuItem key={x.value} onSelect={() => void copy(x.value)}>{x.label}</DropdownMenuItem>)}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog?.kind === "transition" && (
        <ReasonDialog open onOpenChange={(o) => !o && setDialog(null)} title={transitionTitle(t, dialog.to, c.status)} description={t("staff.actions.reasonDescription")}
          confirmLabel={transitionTitle(t, dialog.to, c.status)} destructive={dialog.to === "closed"} onConfirm={(reason) => transition(dialog.to, reason)} />
      )}
      {dialog?.kind === "queue" && <QueueDialog c={c} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "publish" && <PublishDialog c={c} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "correction" && <CorrectionSheet c={c} onClose={() => setDialog(null)} onDone={done} />}
    </>
  )
}

const transitionTitle = (t: (k: string) => string, to: string, from: string) =>
  to === "investigating" && from === "reviewing" ? t("staff.actions.sendBack") : to === "closed" ? t("staff.actions.close") : to === "requested" && from === "closed" ? t("staff.actions.reopen") : to === "requested" ? t("staff.actions.giveBack") : t("staff.actions.take")

function QueueDialog({ c, onClose, onDone }: { c: CaseOut; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [v, setV] = React.useState({ reason: "", adjustment: "", risk: c.risk ?? "none", reach: "" })
  const [touched, setTouched] = React.useState(false)
  const adj = v.adjustment.trim() === "" ? null : Number(v.adjustment)
  const reach = v.reach.trim() === "" ? null : Number(v.reach)
  const bad = {
    reason: !v.reason.trim(),
    adjustment: adj !== null && !(Number.isInteger(adj) && adj >= -100 && adj <= 100),
    reach: reach !== null && !(Number.isInteger(reach) && reach >= 0),
    nothing: adj === null && reach === null && v.risk === (c.risk ?? "none"),
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (Object.values(bad).some(Boolean)) return
    const body: Record<string, unknown> = { reason: v.reason.trim() }
    if (adj !== null) body.adjustment = adj
    if (reach !== null) body.reach = reach
    if (v.risk !== (c.risk ?? "none")) body.risk = v.risk
    const r = await run(() => call("POST", `/v1/cases/${c.short_id}/queue`, body), { success: t("staff.actions.queueDone") })
    if (r) { onClose(); onDone() }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="contents" noValidate>
          <DialogHeader><DialogTitle>{t("staff.actions.queue")}</DialogTitle><DialogDescription>{t("staff.actions.queueDescription")}</DialogDescription></DialogHeader>
          <FieldGroup>
            <Field data-invalid={(touched && bad.adjustment) || undefined}>
              <FieldLabel htmlFor="queue-adj">{t("staff.actions.adjustment")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Input id="queue-adj" type="number" inputMode="numeric" min={-100} max={100} value={v.adjustment} onChange={(e) => setV({ ...v, adjustment: e.target.value })} aria-invalid={(touched && bad.adjustment) || undefined} className="tabular-nums" />
              <FieldDescription>{t("staff.actions.adjustmentHelp")}</FieldDescription>
              {touched && bad.adjustment && <FieldError>{t("staff.actions.adjustmentError")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("staff.actions.risk")}</FieldLabel>
              <ToggleGroup type="single" variant="outline" spacing={0} value={v.risk} onValueChange={(x) => x && setV({ ...v, risk: x })} aria-label={t("staff.actions.risk")} className="flex-wrap">
                {RISKS.map((r) => <ToggleGroupItem key={r} value={r}>{t(`staff.risk.${r}`)}</ToggleGroupItem>)}
              </ToggleGroup>
              <FieldDescription>{t("staff.actions.riskHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={(touched && bad.reach) || undefined}>
              <FieldLabel htmlFor="queue-reach">{t("staff.actions.reach")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Input id="queue-reach" type="number" inputMode="numeric" min={0} value={v.reach} onChange={(e) => setV({ ...v, reach: e.target.value })} aria-invalid={(touched && bad.reach) || undefined} className="tabular-nums" />
              <FieldDescription>{t("staff.actions.reachHelp")}</FieldDescription>
              {touched && bad.reach && <FieldError>{t("staff.actions.reachError")}</FieldError>}
            </Field>
            <Field data-invalid={(touched && bad.reason) || undefined}>
              <FieldLabel htmlFor="queue-reason">{t("staff.common.reason")}</FieldLabel>
              <Textarea id="queue-reason" rows={2} maxLength={1000} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} aria-invalid={(touched && bad.reason) || undefined} />
              {touched && bad.reason && <FieldError>{t("staff.common.reasonRequired")}</FieldError>}
            </Field>
            {touched && bad.nothing && !bad.adjustment && !bad.reach && <FieldError>{t("staff.actions.queueNothing")}</FieldError>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <BusyButton type="submit" busy={busy}>{t("staff.actions.queueSubmit")}</BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function PublishDialog({ c, onClose, onDone }: { c: CaseOut; onClose: () => void; onDone: () => void }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [url, setUrl] = React.useState(c.published_url ?? "")
  const [touched, setTouched] = React.useState(false)
  const ok = /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+/.test(url.trim())
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!ok) return
    const r = await run(() => call("POST", `/v1/cases/${c.short_id}/publish`, { url: url.trim(), expected_version: c.version }), { success: t("staff.actions.publishDone") })
    if (r) { onClose(); onDone() }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="contents" noValidate>
          <DialogHeader><DialogTitle>{t("staff.actions.publish")}</DialogTitle><DialogDescription>{t("staff.actions.publishDescription")}</DialogDescription></DialogHeader>
          <FieldGroup>
            <Field data-invalid={(touched && !ok) || undefined}>
              <FieldLabel htmlFor="publish-url">{t("staff.actions.publishUrl")}</FieldLabel>
              <Input id="publish-url" type="url" inputMode="url" placeholder="https://x.com/seat12a/status/…" value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={(touched && !ok) || undefined} />
              {touched && !ok && <FieldError>{t("staff.actions.publishError")}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
            <BusyButton type="submit" busy={busy}>{t("staff.actions.publishSubmit")}</BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* A correction is a whole new version of the published verdict (CorrectionIn = VerdictIn + kind + public reason). */
function CorrectionSheet({ c, onClose, onDone }: { c: CaseOut; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useI18n()
  const { busy, run } = useAction()
  const verdict = useLoad(() => call<{ published: VerdictOut | null }>("GET", `/v1/cases/${c.short_id}/verdict`), [c.short_id])
  const [form, setForm] = React.useState<VerdictForm>(emptyVerdict())
  const [kind, setKind] = React.useState<string>("clarification")
  const [reason, setReason] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  const published = verdict.data?.published ?? null
  React.useEffect(() => { if (published) setForm(fromVerdict(published)) }, [published])
  const errors = touched ? verdictErrors(form) : {}
  const sameVeracity = !published || form.veracity === published.veracity
  const kindError = kind === "verdict_change" ? sameVeracity : !sameVeracity
  const reasonError = !reason.trim()
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(verdictErrors(form)).length || kindError || reasonError) return
    const r = await run(() => call("POST", `/v1/cases/${c.short_id}/corrections`, { ...toPayload(form), kind, reason: reason.trim() }), { success: t("staff.actions.correctionDone") })
    if (r) { onClose(); onDone() }
  }
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} className="contents" noValidate>
          <SheetHeader><SheetTitle>{t("staff.actions.correct")}</SheetTitle><SheetDescription>{t("staff.actions.correctionDescription")}</SheetDescription></SheetHeader>
          <div className="flex flex-1 flex-col gap-6 px-4">
            {!published && !verdict.error && <p className="text-sm text-muted-foreground">{t("common.loading")}</p>}
            {verdict.error ? <p className="text-sm text-destructive">{t("staff.common.loadFailed")}</p> : null}
            <FieldGroup>
              <Field data-invalid={(touched && kindError) || undefined}>
                <FieldLabel>{t("staff.actions.correctionKind")}</FieldLabel>
                <ToggleGroup type="single" variant="outline" spacing={0} value={kind} onValueChange={(x) => x && setKind(x)} aria-label={t("staff.actions.correctionKind")} className="flex-wrap">
                  {KINDS.map((k) => <ToggleGroupItem key={k} value={k}>{valueLabel(t, locale, "correctionKinds", k)}</ToggleGroupItem>)}
                </ToggleGroup>
                <FieldDescription>{t(`staff.actions.kindHelp.${kind}`)}</FieldDescription>
                {touched && kindError && <FieldError>{t(kind === "verdict_change" ? "staff.actions.kindNeedsChange" : "staff.actions.kindSameVeracity")}</FieldError>}
              </Field>
              <Field data-invalid={(touched && reasonError) || undefined}>
                <FieldLabel htmlFor="corr-reason">{t("staff.actions.correctionReason")}</FieldLabel>
                <Textarea id="corr-reason" rows={3} maxLength={4000} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={(touched && reasonError) || undefined} />
                <FieldDescription>{t("staff.actions.correctionReasonHelp")}</FieldDescription>
                {touched && reasonError && <FieldError>{t("staff.common.reasonRequired")}</FieldError>}
              </Field>
            </FieldGroup>
            {published && <VerdictFields form={form} onChange={setForm} errors={errors} idPrefix="correction" />}
          </div>
          <SheetFooter>
            <BusyButton type="submit" busy={busy} disabled={!published}>{t("staff.actions.correctionSubmit")}</BusyButton>
            <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
