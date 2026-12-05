/*
 * Create or edit a registry entry. Editing sends only the fields that changed, with the version the form was opened on
 * (optimistic lock: a 409 TWR-ATL-014 means someone saved first) and a mandatory reason. The tier depends on the
 * editorial process, never on political orientation; a statutory independence needs an external criterion.
 */
import * as React from "react"
import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/i18n/react"
import { call, TowerError } from "@/lib/tower-browser"
import { CountryPicker } from "@/components/sources/country-picker"
import { optionLabel, orNull, toList, useErrorText } from "@/components/sources/kit"
import { INDEPENDENCE_BASES, KIND_SUGGESTIONS, KNOWN_TIERS, type RegistryEntry } from "@/components/sources/registry/model"

interface FormState {
  domain: string; publisher: string; tier: string; kind: string; country: string | null; aliases: string
  qid: string; controlledBy: string; controlledByQid: string; controlledByAliases: string
  statutory: boolean; basis: string; reason: string
}

const blank = (): FormState => ({ domain: "", publisher: "", tier: "", kind: "", country: null, aliases: "", qid: "", controlledBy: "", controlledByQid: "", controlledByAliases: "", statutory: false, basis: "", reason: "" })
const fromEntry = (e: RegistryEntry): FormState => ({
  domain: e.domain, publisher: e.publisher, tier: e.tier, kind: e.kind, country: e.country, aliases: e.aliases.join("\n"), qid: e.qid ?? "",
  controlledBy: e.controlled_by ?? "", controlledByQid: e.controlled_by_qid ?? "", controlledByAliases: e.controlled_by_aliases.join("\n"),
  statutory: e.statutory_independence, basis: e.independence_basis ?? "", reason: "",
})
const QID = /^Q[1-9]\d*$/

export function EntryFormDialog({ open, onOpenChange, entry, extraTiers = [], onSaved }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Present: edit this entry. Absent: create one. */
  entry?: RegistryEntry
  extraTiers?: string[]
  onSaved: (entry: RegistryEntry, created: boolean) => void
}) {
  const { t, locale } = useI18n()
  const text = useErrorText()
  const [form, setForm] = React.useState<FormState>(blank)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [conflict, setConflict] = React.useState(false)
  const [touched, setTouched] = React.useState(false)
  const uid = React.useId()
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))

  /* (Re)start from the entry when the dialog opens or the entry changes version (after a conflict reload). */
  React.useEffect(() => {
    if (open) { setForm(entry ? fromEntry(entry) : blank()); setError(null); setConflict(false); setTouched(false) }
  }, [open, entry?.id, entry?.version])

  const tiers = [...new Set([...KNOWN_TIERS, ...extraTiers, ...(entry ? [entry.tier] : [])])]
  const problems = {
    domain: !entry && !form.domain.trim(),
    publisher: !form.publisher.trim(),
    tier: !form.tier,
    kind: !form.kind.trim(),
    reason: !form.reason.trim(),
    qid: !!form.qid.trim() && !QID.test(form.qid.trim()),
    controlledByQid: !!form.controlledByQid.trim() && !QID.test(form.controlledByQid.trim()),
    basis: form.statutory && !form.basis,
  }
  const invalid = Object.values(problems).some(Boolean)

  const payload = () => ({
    publisher: form.publisher.trim(), tier: form.tier, kind: form.kind.trim(), country: form.country,
    aliases: toList(form.aliases), qid: orNull(form.qid), controlled_by: orNull(form.controlledBy), controlled_by_qid: orNull(form.controlledByQid),
    controlled_by_aliases: toList(form.controlledByAliases), statutory_independence: form.statutory, independence_basis: form.statutory ? form.basis : null,
  })
  /* What changed compared with the entry being edited. */
  const changes = React.useMemo(() => {
    if (!entry) return null
    const next = payload() as Record<string, unknown>
    const before: Record<string, unknown> = {
      publisher: entry.publisher, tier: entry.tier, kind: entry.kind, country: entry.country, aliases: entry.aliases, qid: entry.qid,
      controlled_by: entry.controlled_by, controlled_by_qid: entry.controlled_by_qid, controlled_by_aliases: entry.controlled_by_aliases,
      statutory_independence: entry.statutory_independence, independence_basis: entry.independence_basis,
    }
    return Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, entry])
  const nothingToSave = !!entry && Object.keys(changes ?? {}).length === 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (invalid || nothingToSave) return
    setBusy(true); setError(null); setConflict(false)
    try {
      if (entry) {
        const saved = await call<RegistryEntry>("PATCH", `/v1/registry/${entry.id}`, { version: entry.version, reason: form.reason.trim(), ...changes })
        toast.success(t("sources.registry.toast.updated", { domain: saved.domain }))
        onSaved(saved, false)
      } else {
        const saved = await call<RegistryEntry>("POST", "/v1/registry", { domain: form.domain.trim().toLowerCase(), reason: form.reason.trim(), ...payload() })
        toast.success(t("sources.registry.toast.created", { domain: saved.domain }))
        onSaved(saved, true)
      }
      onOpenChange(false)
    } catch (err) {
      if (err instanceof TowerError && err.code === "TWR-ATL-014") setConflict(true)
      else setError(text(err))
    } finally { setBusy(false) }
  }

  async function reload() {
    if (!entry) return
    setBusy(true)
    try { onSaved(await call<RegistryEntry>("GET", `/v1/registry/${entry.id}`), false) } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }

  const bad = (k: keyof typeof problems) => touched && problems[k] ? true : undefined
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{entry ? t("sources.registry.form.editTitle", { domain: entry.domain }) : t("sources.registry.form.createTitle")}</DialogTitle>
            <DialogDescription>{t("sources.registry.rule")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {!entry && (
              <Field data-invalid={bad("domain")}>
                <FieldLabel htmlFor={`${uid}-domain`}>{t("sources.registry.fields.domain")}</FieldLabel>
                <Input id={`${uid}-domain`} value={form.domain} onChange={(e) => set("domain", e.target.value)} placeholder="insee.fr" autoComplete="off" maxLength={300} aria-invalid={bad("domain")} />
                <FieldDescription>{t("sources.registry.form.domainHelp")}</FieldDescription>
              </Field>
            )}
            <Field data-invalid={bad("publisher")}>
              <FieldLabel htmlFor={`${uid}-publisher`}>{t("sources.registry.fields.publisher")}</FieldLabel>
              <Input id={`${uid}-publisher`} value={form.publisher} onChange={(e) => set("publisher", e.target.value)} maxLength={500} aria-invalid={bad("publisher")} />
            </Field>
            <Field data-invalid={bad("tier")}>
              <FieldLabel htmlFor={`${uid}-tier`}>{t("sources.registry.fields.tier")}</FieldLabel>
              <Select value={form.tier} onValueChange={(v) => set("tier", v)}>
                <SelectTrigger id={`${uid}-tier`} className="w-full" aria-invalid={bad("tier")}><SelectValue placeholder={t("sources.registry.form.tierPlaceholder")} /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {tiers.map((x) => <SelectItem key={x} value={x}>{optionLabel(t, locale, "registry.tiers", x)}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>{t("sources.registry.form.tierHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={bad("kind")}>
              <FieldLabel htmlFor={`${uid}-kind`}>{t("sources.registry.fields.kind")}</FieldLabel>
              <Input id={`${uid}-kind`} value={form.kind} onChange={(e) => set("kind", e.target.value)} list={`${uid}-kinds`} maxLength={32} autoComplete="off" aria-invalid={bad("kind")} />
              <datalist id={`${uid}-kinds`}>{KIND_SUGGESTIONS.map((k) => <option key={k} value={k}>{optionLabel(t, locale, "registry.kinds", k)}</option>)}</datalist>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-country`}>{t("sources.registry.fields.country")}</FieldLabel>
              <CountryPicker id={`${uid}-country`} value={form.country} onChange={(c) => set("country", c)} placeholder={t("sources.registry.form.countryPlaceholder")} noneLabel={t("sources.registry.form.noCountry")} />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-aliases`}>{t("sources.registry.fields.aliases")}</FieldLabel>
              <Textarea id={`${uid}-aliases`} value={form.aliases} onChange={(e) => set("aliases", e.target.value)} rows={2} />
              <FieldDescription>{t("sources.registry.form.aliasesHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={bad("qid")}>
              <FieldLabel htmlFor={`${uid}-qid`}>{t("sources.registry.fields.qid")}</FieldLabel>
              <Input id={`${uid}-qid`} value={form.qid} onChange={(e) => set("qid", e.target.value)} placeholder="Q1234" maxLength={32} autoComplete="off" aria-invalid={bad("qid")} />
              {bad("qid") && <FieldError>{t("sources.registry.form.qidInvalid")}</FieldError>}
            </Field>

            <FieldSet>
              <FieldLegend>{t("sources.registry.form.controlLegend")}</FieldLegend>
              <FieldDescription>{t("sources.registry.form.controlHelp")}</FieldDescription>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor={`${uid}-cb`}>{t("sources.registry.fields.controlledBy")}</FieldLabel>
                  <Input id={`${uid}-cb`} value={form.controlledBy} onChange={(e) => set("controlledBy", e.target.value)} maxLength={500} />
                </Field>
                <Field data-invalid={bad("controlledByQid")}>
                  <FieldLabel htmlFor={`${uid}-cbq`}>{t("sources.registry.fields.controlledByQid")}</FieldLabel>
                  <Input id={`${uid}-cbq`} value={form.controlledByQid} onChange={(e) => set("controlledByQid", e.target.value)} placeholder="Q5678" maxLength={32} autoComplete="off" aria-invalid={bad("controlledByQid")} />
                  {bad("controlledByQid") && <FieldError>{t("sources.registry.form.qidInvalid")}</FieldError>}
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${uid}-cba`}>{t("sources.registry.fields.controlledByAliases")}</FieldLabel>
                  <Textarea id={`${uid}-cba`} value={form.controlledByAliases} onChange={(e) => set("controlledByAliases", e.target.value)} rows={2} />
                </Field>
              </FieldGroup>
            </FieldSet>

            <FieldSet>
              <FieldLegend>{t("sources.registry.form.independenceLegend")}</FieldLegend>
              <FieldGroup>
                <Field orientation="horizontal">
                  <Switch id={`${uid}-ind`} checked={form.statutory} onCheckedChange={(v) => set("statutory", v)} />
                  <FieldLabel htmlFor={`${uid}-ind`}>{t("sources.registry.fields.statutoryIndependence")}</FieldLabel>
                </Field>
                <FieldDescription>{t("sources.registry.form.independenceHelp")}</FieldDescription>
                {form.statutory && (
                  <Field data-invalid={bad("basis")}>
                    <FieldLabel htmlFor={`${uid}-basis`}>{t("sources.registry.fields.independenceBasis")}</FieldLabel>
                    <Select value={form.basis} onValueChange={(v) => set("basis", v)}>
                      <SelectTrigger id={`${uid}-basis`} className="w-full" aria-invalid={bad("basis")}><SelectValue placeholder={t("sources.registry.form.basisPlaceholder")} /></SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {INDEPENDENCE_BASES.map((b) => <SelectItem key={b} value={b}>{optionLabel(t, locale, "registry.bases", b)}</SelectItem>)}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    {bad("basis") && <FieldError>{t("sources.registry.form.basisRequired")}</FieldError>}
                  </Field>
                )}
              </FieldGroup>
            </FieldSet>

            <Field data-invalid={bad("reason") || !!error || undefined}>
              <FieldLabel htmlFor={`${uid}-reason`}>{t("common.reason")}</FieldLabel>
              <Textarea id={`${uid}-reason`} value={form.reason} onChange={(e) => set("reason", e.target.value)} placeholder={t("common.reasonPlaceholder")} rows={2} maxLength={2000} aria-invalid={bad("reason")} />
              <FieldDescription>{t("sources.registry.form.reasonHelp")}</FieldDescription>
              {error && <FieldError>{error}</FieldError>}
            </Field>
          </FieldGroup>
          {conflict && (
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertDescription>
                <p>{t("sources.errors.TWR-ATL-014")}</p>
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={reload} disabled={busy}>
                  <RefreshCwIcon data-icon="inline-start" />{t("sources.registry.form.reloadEntry")}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy || nothingToSave}>
              {busy && <Spinner data-icon="inline-start" />}
              {entry ? t("sources.registry.form.save") : t("sources.registry.form.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
