/*
 * The verdict form of docs/tower/methodologie.md (four verdicts, the context axis, the closed list of mechanisms, "what
 * would change this verdict", the fixed uncertainty vocabulary, the six orientation tests). Shared by the draft of the
 * instruction tab and by the correction sheet of the actions menu: both send a VerdictIn.
 */
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"

export const VERACITIES = ["true", "misleading", "false", "unverifiable"] as const
export const CONTEXT_NEEDS = ["none", "useful", "necessary"] as const
export const CONTEXT_TYPES = ["outdated", "recycled_media", "manipulated_media", "cherry_picking", "missing_baseline", "quote_integrity", "misrepresented_source", "causation", "definition", "scope", "procedure", "scientific_uncertainty", "satire", "missing_event_context", "developing"] as const
export const CERTAINTIES = ["established", "very_likely", "likely", "uncertain"] as const
/* Keys of the `orientation` object. The API reference does not name them (dict[string, boolean]); these are ours. */
export const ORIENTATION_TESTS = ["scope", "inverted_half_truth", "sensitivity", "framing", "mirror", "best_objection"] as const
export const NOTE_LIMIT = 280

export interface VerdictOut {
  public_id: string; version: number; status: string; veracity: string; context_need: string; context_types: string[]; note: string
  note_lang: string; links: string[]; fact_sheet: string | null; would_change: string; certainty: string; published_at: string | null
  correction_kind: string | null; correction_reason: string | null; orientation?: Record<string, boolean> | null
  drafted_by?: string | null; validated_by?: string | null; submitted_at?: string | null
}

export interface VerdictForm {
  veracity: string; context_need: string; context_types: string[]; note: string; note_lang: string; links: string
  fact_sheet: string; would_change: string; certainty: string; orientation: Record<string, boolean>
}

export const emptyVerdict = (): VerdictForm => ({ veracity: "", context_need: "none", context_types: [], note: "", note_lang: "fr", links: "", fact_sheet: "", would_change: "", certainty: "", orientation: {} })

export const fromVerdict = (v: VerdictOut | null | undefined): VerdictForm => !v ? emptyVerdict() : {
  veracity: v.veracity, context_need: v.context_need, context_types: v.context_types ?? [], note: v.note, note_lang: v.note_lang,
  links: (v.links ?? []).join("\n"), fact_sheet: v.fact_sheet ?? "", would_change: v.would_change, certainty: v.certainty, orientation: { ...(v.orientation ?? {}) },
}

export const splitLinks = (text: string) => text.split(/\s+/).map((x) => x.trim()).filter(Boolean)

export const toPayload = (f: VerdictForm) => ({
  veracity: f.veracity, context_need: f.context_need, context_types: f.context_types, note: f.note.trim(), note_lang: f.note_lang,
  links: splitLinks(f.links), fact_sheet: f.fact_sheet.trim() || null, would_change: f.would_change.trim(), certainty: f.certainty, orientation: f.orientation,
})

/** Context levels that go with a verdict (methodologie.md § Règles de cohérence). */
export const allowedContext = (veracity: string): readonly string[] =>
  veracity === "true" ? ["none", "useful"] : veracity === "misleading" ? ["necessary"] : veracity === "unverifiable" ? ["useful", "necessary"] : CONTEXT_NEEDS

/** The note length without its links (the 280 characters of the rules do not count them). */
export const noteLength = (note: string) => note.replace(/https?:\/\/\S+/g, "").trim().length

/** Error message keys (staff.verdict.errors.*) by field; empty when the form can be sent. */
export function verdictErrors(f: VerdictForm): Record<string, string> {
  const e: Record<string, string> = {}
  if (!f.veracity) e.veracity = "veracity"
  if (!allowedContext(f.veracity || "false").includes(f.context_need)) e.context_need = "contextNeed"
  if (f.veracity === "misleading" && f.context_types.length === 0) e.context_types = "mechanism"
  if (!f.note.trim()) e.note = "note"
  if (!f.would_change.trim()) e.would_change = "wouldChange"
  if (!f.certainty) e.certainty = "certainty"
  if (splitLinks(f.links).length > 10) e.links = "links"
  return e
}

export function VerdictFields({ form, onChange, errors, idPrefix }: { form: VerdictForm; onChange: (f: VerdictForm) => void; errors: Record<string, string>; idPrefix: string }) {
  const { t, locale } = useI18n()
  const set = <K extends keyof VerdictForm>(k: K, v: VerdictForm[K]) => onChange({ ...form, [k]: v })
  const err = (k: string) => errors[k] ? t(`staff.verdict.errors.${errors[k]}`) : null
  const allowed = allowedContext(form.veracity || "false")
  const setVeracity = (v: string) => {
    const ok = allowedContext(v)
    onChange({ ...form, veracity: v, context_need: ok.includes(form.context_need) ? form.context_need : ok[0] })
  }
  const length = noteLength(form.note)
  const mechanism = form.veracity === "misleading"
  return (
    <FieldGroup>
      <Field data-invalid={!!errors.veracity || undefined}>
        <FieldLabel>{t("staff.verdict.veracity")}</FieldLabel>
        <ToggleGroup type="single" variant="outline" spacing={0} value={form.veracity} onValueChange={(v) => v && setVeracity(v)} aria-label={t("staff.verdict.veracity")} className="flex-wrap">
          {VERACITIES.map((v) => <ToggleGroupItem key={v} value={v} aria-invalid={!!errors.veracity || undefined}>{valueLabel(t, locale, "veracity", v)}</ToggleGroupItem>)}
        </ToggleGroup>
        {form.veracity ? <FieldDescription>{t(`staff.verdict.veracityHelp.${form.veracity}`)}</FieldDescription> : <FieldDescription>{t("staff.verdict.veracityHint")}</FieldDescription>}
        {err("veracity") && <FieldError>{err("veracity")}</FieldError>}
      </Field>

      <Field data-invalid={!!errors.context_need || undefined}>
        <FieldLabel>{t("staff.verdict.contextNeed")}</FieldLabel>
        <ToggleGroup type="single" variant="outline" spacing={0} value={form.context_need} onValueChange={(v) => v && set("context_need", v)} aria-label={t("staff.verdict.contextNeed")} className="flex-wrap">
          {CONTEXT_NEEDS.map((c) => <ToggleGroupItem key={c} value={c} disabled={!allowed.includes(c)}>{valueLabel(t, locale, "contextNeed", c)}</ToggleGroupItem>)}
        </ToggleGroup>
        <FieldDescription>{t("staff.verdict.contextNeedHelp")}</FieldDescription>
        {err("context_need") && <FieldError>{err("context_need")}</FieldError>}
      </Field>

      <FieldSet data-invalid={!!errors.context_types || undefined}>
        <FieldLegend variant="label">{mechanism ? t("staff.verdict.mechanism") : t("staff.verdict.contextTypes")}</FieldLegend>
        <FieldDescription>{mechanism ? t("staff.verdict.mechanismHelp") : t("staff.verdict.contextTypesHelp")}</FieldDescription>
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTEXT_TYPES.map((c) => (
            <Field key={c} orientation="horizontal">
              <Checkbox id={`${idPrefix}-type-${c}`} checked={form.context_types.includes(c)}
                onCheckedChange={(on) => set("context_types", on ? [...form.context_types, c] : form.context_types.filter((x) => x !== c))} />
              <FieldLabel htmlFor={`${idPrefix}-type-${c}`} className="font-normal">{valueLabel(t, locale, "contextTypes", c)}</FieldLabel>
            </Field>
          ))}
        </div>
        {err("context_types") && <FieldError>{err("context_types")}</FieldError>}
      </FieldSet>

      <Field data-invalid={!!errors.note || undefined}>
        <FieldLabel htmlFor={`${idPrefix}-note`}>{t("staff.verdict.note")}</FieldLabel>
        <Textarea id={`${idPrefix}-note`} value={form.note} onChange={(e) => set("note", e.target.value)} rows={4} maxLength={4000} aria-invalid={!!errors.note || undefined} />
        <FieldDescription className={length > NOTE_LIMIT ? "text-destructive" : undefined}>{t("staff.verdict.noteCount", { count: length, max: NOTE_LIMIT })}</FieldDescription>
        {err("note") && <FieldError>{err("note")}</FieldError>}
      </Field>

      <Field>
        <FieldLabel>{t("staff.verdict.noteLang")}</FieldLabel>
        <ToggleGroup type="single" variant="outline" spacing={0} value={form.note_lang} onValueChange={(v) => v && set("note_lang", v)} aria-label={t("staff.verdict.noteLang")}>
          <ToggleGroupItem value="fr">{t("staff.verdict.langFr")}</ToggleGroupItem>
          <ToggleGroupItem value="en">{t("staff.verdict.langEn")}</ToggleGroupItem>
        </ToggleGroup>
      </Field>

      <Field data-invalid={!!errors.links || undefined}>
        <FieldLabel htmlFor={`${idPrefix}-links`}>{t("staff.verdict.links")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
        <Textarea id={`${idPrefix}-links`} value={form.links} onChange={(e) => set("links", e.target.value)} rows={2} aria-invalid={!!errors.links || undefined} placeholder="https://" />
        <FieldDescription>{t("staff.verdict.linksHelp")}</FieldDescription>
        {err("links") && <FieldError>{err("links")}</FieldError>}
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-sheet`}>{t("staff.verdict.factSheet")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
        <Textarea id={`${idPrefix}-sheet`} value={form.fact_sheet} onChange={(e) => set("fact_sheet", e.target.value)} rows={5} maxLength={20000} />
        <FieldDescription>{t("staff.verdict.factSheetHelp")}</FieldDescription>
      </Field>

      <Field data-invalid={!!errors.would_change || undefined}>
        <FieldLabel htmlFor={`${idPrefix}-change`}>{t("staff.verdict.wouldChange")}</FieldLabel>
        <Textarea id={`${idPrefix}-change`} value={form.would_change} onChange={(e) => set("would_change", e.target.value)} rows={3} maxLength={4000} aria-invalid={!!errors.would_change || undefined} />
        <FieldDescription>{t("staff.verdict.wouldChangeHelp")}</FieldDescription>
        {err("would_change") && <FieldError>{err("would_change")}</FieldError>}
      </Field>

      <Field data-invalid={!!errors.certainty || undefined}>
        <FieldLabel>{t("staff.verdict.certainty")}</FieldLabel>
        <ToggleGroup type="single" variant="outline" spacing={0} value={form.certainty} onValueChange={(v) => v && set("certainty", v)} aria-label={t("staff.verdict.certainty")} className="flex-wrap">
          {CERTAINTIES.map((c) => <ToggleGroupItem key={c} value={c}>{t(`staff.verdict.certainties.${c}`)}</ToggleGroupItem>)}
        </ToggleGroup>
        <FieldDescription>{form.certainty ? t(`staff.verdict.certaintyHelp.${form.certainty}`) : t("staff.verdict.certaintyHint")}</FieldDescription>
        {err("certainty") && <FieldError>{err("certainty")}</FieldError>}
      </Field>

      <OrientationFields value={form.orientation} onChange={(o) => set("orientation", o)} idPrefix={idPrefix} legend={t("staff.verdict.orientation")} help={t("staff.verdict.orientationHelp")} />
    </FieldGroup>
  )
}

/** The six orientation tests of methodologie.md § 6, with their exact questions, as checkboxes. */
export function OrientationFields({ value, onChange, idPrefix, legend, help }: { value: Record<string, boolean>; onChange: (v: Record<string, boolean>) => void; idPrefix: string; legend: string; help: string }) {
  const { t } = useI18n()
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <FieldDescription>{help}</FieldDescription>
      <FieldGroup className="gap-4">
        {ORIENTATION_TESTS.map((k) => (
          <Field key={k} orientation="horizontal">
            <Checkbox id={`${idPrefix}-test-${k}`} checked={!!value[k]} onCheckedChange={(on) => onChange({ ...value, [k]: on === true })} />
            <FieldContent>
              <FieldLabel htmlFor={`${idPrefix}-test-${k}`}>{t(`staff.orientation.${k}.title`)}</FieldLabel>
              <FieldDescription>{t(`staff.orientation.${k}.question`)}</FieldDescription>
            </FieldContent>
          </Field>
        ))}
      </FieldGroup>
    </FieldSet>
  )
}

export const orientationDone = (o: Record<string, boolean> | null | undefined) => ORIENTATION_TESTS.every((k) => !!o?.[k])
