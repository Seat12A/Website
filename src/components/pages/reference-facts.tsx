/* Reference facts (official figures a verdict can lean on): list, detail with value bands, validate or reject, create. */
import * as React from "react"
import { CheckIcon, MoreHorizontalIcon, PlusIcon, RefreshCwIcon, XIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { AccessGate, BusyButton, ExtLink, ListSkeleton, LoadError, ReasonDialog, Term, useAction, useLoad } from "@/components/cases/staff/shared"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call, qs } from "@/lib/tower-browser"

interface Fact {
  id: string; indicator: string; label: string; definition_variant: string | null; value: string | null; unit: string; unit_scale: string | null
  period_start: string; period_end: string; territory: string; source_url: string; source_name: string; published_at: string; next_publication: string | null
  status: string; origin: string; created_by: string; validated_by: string | null; validated_at: string | null
}
interface Band { id: string; band: string; side: string; label: string; veracity: string; context_need: string; context_types: string[]; status: string; validated_by: string; validated_at: string | null }

const STATUSES = ["all", "pending", "validated", "rejected"] as const
const statusVariant = (s: string) => (s === "validated" ? "secondary" : s === "rejected" ? "destructive" : "outline")

export function ReferenceFactsPage({ locale, sidebarOpen }: PageProps) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="reference-facts" breadcrumb={[{ key: "nav.referenceFacts" }]}>
      <Facts />
    </AppShell>
  )
}

function Facts() {
  const { t, f } = useI18n()
  const { can } = useSession()
  const { run } = useAction()
  const [status, setStatus] = React.useState<string>("all")
  const [selected, setSelected] = React.useState<Fact | null>(null)
  const [creating, setCreating] = React.useState(false)
  const [rejecting, setRejecting] = React.useState<Fact | null>(null)
  const load = useLoad(() => call<Fact[]>("GET", `/v1/reference-facts${qs({ status: status === "all" ? undefined : status, limit: 100 })}`), [status])
  const canValidate = can("reference_facts:validate")

  const validate = async (fact: Fact) => {
    const r = await run(() => call<Fact>("POST", `/v1/reference-facts/${fact.id}/validate`), { success: t("staff.facts.validated") })
    if (r) { load.reload(); setSelected((s) => (s?.id === fact.id ? r.data : s)) }
  }
  return (
    <PageBody wide>
      <PageHeader title={t("staff.facts.title")} description={t("staff.facts.description")} actions={
        <>
          <Button variant="outline" size="sm" onClick={load.reload} disabled={load.loading}>{load.loading ? <Spinner data-icon="inline-start" /> : <RefreshCwIcon data-icon="inline-start" />}{t("staff.common.refresh")}</Button>
          {can("reference_facts:write") && <Button size="sm" onClick={() => setCreating(true)}><PlusIcon data-icon="inline-start" />{t("staff.facts.create")}</Button>}
        </>
      } />
      <AccessGate permission="cases:read">
        <div className="flex flex-col gap-4">
          <ToggleGroup type="single" variant="outline" spacing={0} value={status} onValueChange={(v) => v && setStatus(v)} aria-label={t("staff.facts.filter")} className="flex-wrap">
            {STATUSES.map((s) => <ToggleGroupItem key={s} value={s}>{t(`staff.facts.filters.${s}`)}</ToggleGroupItem>)}
          </ToggleGroup>
          {!load.data ? (load.error ? <LoadError error={load.error} onRetry={load.reload} /> : <ListSkeleton />) : !load.data.length ? (
            <Empty>
              <EmptyHeader><EmptyTitle>{t("staff.facts.emptyTitle")}</EmptyTitle><EmptyDescription>{t("staff.facts.emptyDescription")}</EmptyDescription></EmptyHeader>
              {can("reference_facts:write") && <EmptyContent><Button onClick={() => setCreating(true)}>{t("staff.facts.create")}</Button></EmptyContent>}
            </Empty>
          ) : (
            <>
              {load.error && <LoadError error={load.error} onRetry={load.reload} />}
              <div className="max-h-[70dvh] overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible">
                <Table className="min-w-[52rem] tabular-nums">
                  <TableHeader>
                    <TableRow>
                      {(["fact", "value", "period", "territory", "status"] as const).map((k) => <TableHead key={k} className={`sticky top-0 z-10 bg-background ${k === "value" ? "text-end" : ""}`}>{t(`staff.facts.columns.${k}`)}</TableHead>)}
                      <TableHead className="sticky top-0 z-10 w-12 bg-background"><span className="sr-only">{t("staff.common.actions")}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {load.data.map((x) => (
                      <TableRow key={x.id} className="cursor-pointer" onClick={() => setSelected(x)}>
                        <TableCell className="max-w-sm whitespace-normal">
                          <button type="button" className="text-start font-medium text-pretty underline-offset-4 outline-none hover:underline focus-visible:underline" onClick={(e) => { e.stopPropagation(); setSelected(x) }}>{x.label}</button>
                          <span className="block text-xs text-muted-foreground">{x.indicator}</span>
                        </TableCell>
                        <TableCell className="text-end">{x.value} {x.unit}</TableCell>
                        <TableCell>{t("staff.facts.period", { from: f.date(x.period_start), to: f.date(x.period_end) })}</TableCell>
                        <TableCell>{x.territory}</TableCell>
                        <TableCell><Badge variant={statusVariant(x.status)}>{t(`staff.facts.statuses.${x.status}`)}</Badge></TableCell>
                        <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={t("staff.common.actions")}><MoreHorizontalIcon /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuGroup>
                                <DropdownMenuItem onSelect={() => setSelected(x)}>{t("staff.common.details")}</DropdownMenuItem>
                                {canValidate && x.status === "pending" && <DropdownMenuItem onSelect={() => void validate(x)}>{t("staff.facts.validate")}</DropdownMenuItem>}
                                {canValidate && x.status === "pending" && <DropdownMenuItem variant="destructive" onSelect={() => setRejecting(x)}>{t("staff.facts.reject")}</DropdownMenuItem>}
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>
      </AccessGate>
      <FactSheet fact={selected} onClose={() => setSelected(null)} canValidate={canValidate} onValidate={validate} onReject={setRejecting} />
      <CreateFact open={creating} onOpenChange={setCreating} onCreated={load.reload} />
      <ReasonDialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)} title={t("staff.facts.rejectTitle")} description={t("staff.facts.rejectDescription")}
        confirmLabel={t("staff.facts.reject")} destructive onConfirm={async (reason) => {
          if (!rejecting) return false
          const r = await run(() => call<Fact>("POST", `/v1/reference-facts/${rejecting.id}/reject`, { reason }), { success: t("staff.facts.rejected") })
          if (r) { load.reload(); setSelected((s) => (s?.id === rejecting.id ? r.data : s)) }
          return !!r
        }} />
    </PageBody>
  )
}

function FactSheet({ fact, onClose, canValidate, onValidate, onReject }: { fact: Fact | null; onClose: () => void; canValidate: boolean; onValidate: (f: Fact) => Promise<void>; onReject: (f: Fact) => void }) {
  const { t, f, locale } = useI18n()
  const bands = useLoad(() => (fact ? call<Band[]>("GET", `/v1/reference-facts/${fact.id}/bands`) : Promise.resolve([] as Band[])), [fact?.id])
  const [busy, setBusy] = React.useState(false)
  return (
    <Sheet open={!!fact} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {fact && (
          <>
            <SheetHeader>
              <SheetTitle className="text-pretty">{fact.label}</SheetTitle>
              <SheetDescription>{fact.indicator}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-6 px-4">
              <div className="flex items-center gap-2"><Badge variant={statusVariant(fact.status)}>{t(`staff.facts.statuses.${fact.status}`)}</Badge><span className="text-2xl font-semibold tabular-nums">{fact.value} {fact.unit}</span>{fact.unit_scale && <span className="text-sm text-muted-foreground">{fact.unit_scale}</span>}</div>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Term label={t("staff.facts.columns.period")}>{t("staff.facts.period", { from: f.date(fact.period_start), to: f.date(fact.period_end) })}</Term>
                <Term label={t("staff.facts.columns.territory")}>{fact.territory}</Term>
                <Term label={t("staff.facts.source")}><span className="flex flex-col gap-1">{fact.source_name}<ExtLink url={fact.source_url} /></span></Term>
                <Term label={t("staff.facts.publishedAt")}>{f.date(fact.published_at)}</Term>
                {fact.next_publication && <Term label={t("staff.facts.nextPublication")}>{f.date(fact.next_publication)}</Term>}
                {fact.definition_variant && <Term label={t("staff.facts.variant")}>{fact.definition_variant}</Term>}
                <Term label={t("staff.facts.createdBy")}>{fact.created_by}</Term>
                {fact.validated_by && <Term label={t("staff.facts.validatedBy")}>{fact.validated_by}{fact.validated_at ? `, ${f.date(fact.validated_at)}` : ""}</Term>}
              </dl>
              <div className="flex flex-col gap-3">
                <h3 className="text-base font-semibold">{t("staff.facts.bands")}</h3>
                <p className="text-sm text-muted-foreground">{t("staff.facts.bandsHelp")}</p>
                {!bands.data ? (bands.error ? <LoadError error={bands.error} onRetry={bands.reload} /> : <ListSkeleton rows={2} />) : bands.data.length ? (
                  <ul className="flex flex-col divide-y">
                    {bands.data.map((b) => (
                      <li key={b.id} className="flex flex-col gap-1.5 py-3 first:pt-0">
                        <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{b.label}</span><Badge variant={b.status === "active" || b.status === "validated" ? "secondary" : "outline"}>{hasStatus(t, b.status)}</Badge></div>
                        <div className="flex flex-wrap items-center gap-2"><VerdictBadge veracity={b.veracity} /><Badge variant="outline">{valueLabel(t, locale, "contextNeed", b.context_need)}</Badge></div>
                        <p className="text-xs text-muted-foreground">{b.band} {t(`staff.facts.sides.${b.side}`)}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">{t("staff.facts.noBands")}</p>}
              </div>
            </div>
            {canValidate && fact.status === "pending" && (
              <SheetFooter className="sm:flex-row">
                <BusyButton busy={busy} onClick={async () => { setBusy(true); await onValidate(fact); setBusy(false) }}><CheckIcon data-icon="inline-start" />{t("staff.facts.validate")}</BusyButton>
                <Button variant="destructive" onClick={() => onReject(fact)}><XIcon data-icon="inline-start" />{t("staff.facts.reject")}</Button>
              </SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
const hasStatus = (t: (k: string) => string, s: string) => t(`staff.facts.bandStatuses.${s}`)

const blank = { indicator: "", label: "", value: "", unit: "", unit_scale: "", territory: "FR", period_start: "", period_end: "", source_name: "", source_url: "", published_at: "", next_publication: "", definition_variant: "" }

function CreateFact({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [v, setV] = React.useState(blank)
  const [touched, setTouched] = React.useState(false)
  React.useEffect(() => { if (open) { setV(blank); setTouched(false) } }, [open])
  const required = ["indicator", "label", "value", "unit", "territory", "period_start", "period_end", "source_name", "source_url", "published_at"] as const
  const missing = (k: string) => touched && !(v as Record<string, string>)[k].trim()
  const urlBad = touched && v.source_url.trim() !== "" && !/^https?:\/\//i.test(v.source_url.trim())
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (required.some((k) => !v[k].trim()) || !/^https?:\/\//i.test(v.source_url.trim())) return
    const body = {
      indicator: v.indicator.trim(), label: v.label.trim(), value: Number.isFinite(Number(v.value.replace(",", "."))) && v.value.trim() !== "" ? Number(v.value.replace(",", ".")) : v.value.trim(),
      unit: v.unit.trim(), unit_scale: v.unit_scale.trim() || null, period_start: v.period_start, period_end: v.period_end, territory: v.territory.trim(),
      source_url: v.source_url.trim(), source_name: v.source_name.trim(), published_at: v.published_at, next_publication: v.next_publication || null, definition_variant: v.definition_variant.trim() || null,
    }
    const r = await run(() => call("POST", "/v1/reference-facts", body), { success: t("staff.facts.created") })
    if (r) { onOpenChange(false); onCreated() }
  }
  const field = (k: keyof typeof blank, label: string, extra: { type?: string; help?: string; optional?: boolean; error?: string } = {}) => (
    <Field data-invalid={missing(k) || (k === "source_url" && urlBad) || undefined}>
      <FieldLabel htmlFor={`fact-${k}`}>{label}{extra.optional && <span className="font-normal text-muted-foreground">{t("common.optional")}</span>}</FieldLabel>
      <Input id={`fact-${k}`} type={extra.type ?? "text"} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} aria-invalid={missing(k) || (k === "source_url" && urlBad) || undefined} />
      {extra.help && <FieldDescription>{extra.help}</FieldDescription>}
      {(missing(k) || (k === "source_url" && urlBad)) && <FieldError>{k === "source_url" && urlBad ? t("staff.common.urlInvalid") : t("staff.common.required")}</FieldError>}
    </Field>
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} className="contents" noValidate>
          <DialogHeader><DialogTitle>{t("staff.facts.create")}</DialogTitle><DialogDescription>{t("staff.facts.createDescription")}</DialogDescription></DialogHeader>
          <FieldGroup>
            {field("label", t("staff.facts.fields.label"))}
            {field("indicator", t("staff.facts.fields.indicator"), { help: t("staff.facts.fields.indicatorHelp") })}
            <div className="grid gap-4 sm:grid-cols-3">
              {field("value", t("staff.facts.fields.value"))}
              {field("unit", t("staff.facts.fields.unit"))}
              {field("unit_scale", t("staff.facts.fields.unitScale"), { optional: true })}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {field("territory", t("staff.facts.columns.territory"))}
              {field("period_start", t("staff.facts.fields.periodStart"), { type: "date" })}
              {field("period_end", t("staff.facts.fields.periodEnd"), { type: "date" })}
            </div>
            {field("source_name", t("staff.facts.fields.sourceName"))}
            {field("source_url", t("staff.facts.fields.sourceUrl"), { type: "url" })}
            <div className="grid gap-4 sm:grid-cols-2">
              {field("published_at", t("staff.facts.publishedAt"), { type: "date" })}
              {field("next_publication", t("staff.facts.nextPublication"), { type: "date", optional: true })}
            </div>
            {field("definition_variant", t("staff.facts.variant"), { optional: true, help: t("staff.facts.fields.variantHelp") })}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <BusyButton type="submit" busy={busy}>{t("staff.facts.createSubmit")}</BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
