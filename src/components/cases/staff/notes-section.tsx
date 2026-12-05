import * as React from "react"
import { PlusIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { languageName } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { BusyButton, ExtLink, Section, useAction, WithWhy } from "./shared"
import { Decision, DecisionButtons, statusBadge } from "./evidence-section"
import { NOTE_LIMIT, noteLength, splitLinks } from "./verdict-form"
import type { Ctx } from "./instruction-types"

export function NotesSection({ ctx, defaultOpen = false }: { ctx: Ctx; defaultOpen?: boolean }) {
  const { t, locale } = useI18n()
  const { can } = useSession()
  const open = ["requested", "investigating", "reviewing"].includes(ctx.kase.status)
  const notes = ctx.instruction.notes
  return (
    <Section title={t("staff.notes.title")} description={t("staff.notes.description")}
      actions={can("cases:contribute") ? <WithWhy why={open ? null : t("staff.notes.whyClosed")}><ProposeNote ctx={ctx} defaultOpen={defaultOpen} /></WithWhy> : undefined}>
      {notes.length ? (
        <ul className="flex flex-col divide-y">
          {notes.map((n) => (
            <li key={n.id} className="flex flex-col gap-2 py-3 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-sm text-pretty whitespace-pre-line">{n.text}</p>
                {statusBadge(t, n.status)}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>{languageName(locale, n.lang)}</span>
                {n.links.map((l) => <ExtLink key={l} url={l} className="inline-flex max-w-64 items-center gap-1 text-xs text-primary underline-offset-4 hover:underline" />)}
                {n.contributed_by && <span>{t("staff.contribution.by", { who: n.contributed_by })}</span>}
                {n.mine && <Badge variant="outline">{t("staff.contribution.mine")}</Badge>}
                {n.ai_assisted && <Badge variant="outline">{t("staff.contribution.aiAssisted")}</Badge>}
              </div>
              {n.conflict_of_interest && <p className="text-xs text-muted-foreground">{t("staff.contribution.conflict", { text: n.conflict_of_interest })}</p>}
              <Decision item={n} />
              <DecisionButtons ctx={ctx} kind="notes" item={n} />
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">{t("staff.notes.none")}</p>}
    </Section>
  )
}

function ProposeNote({ ctx, disabled, defaultOpen }: { ctx: Ctx; disabled?: boolean; defaultOpen?: boolean }) {
  const { t } = useI18n()
  const { busy, run } = useAction()
  const [open, setOpen] = React.useState(!!defaultOpen)
  const [v, setV] = React.useState({ text: "", lang: "fr", links: "", ai_assisted: false, conflict_of_interest: "" })
  const [touched, setTouched] = React.useState(false)
  React.useEffect(() => { if (open) { setV({ text: "", lang: "fr", links: "", ai_assisted: false, conflict_of_interest: "" }); setTouched(false) } }, [open])
  const links = splitLinks(v.links)
  const bad = { text: !v.text.trim(), links: links.length > 10 || links.some((l) => !/^https?:\/\//i.test(l)) }
  const length = noteLength(v.text)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (bad.text || bad.links) return
    const r = await run(() => call("POST", `/v1/cases/${ctx.caseId}/notes`, {
      text: v.text.trim(), lang: v.lang, links, ai_assisted: v.ai_assisted, conflict_of_interest: v.conflict_of_interest.trim() || null,
    }), { success: t("staff.notes.proposed") })
    if (r) { setOpen(false); ctx.changed() }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm" disabled={disabled}><PlusIcon data-icon="inline-start" />{t("staff.notes.propose")}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} className="contents" noValidate>
          <DialogHeader>
            <DialogTitle>{t("staff.notes.propose")}</DialogTitle>
            <DialogDescription>{t("staff.notes.proposeDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={(touched && bad.text) || undefined}>
              <FieldLabel htmlFor="note-text">{t("staff.notes.text")}</FieldLabel>
              <Textarea id="note-text" rows={5} maxLength={4000} value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} aria-invalid={(touched && bad.text) || undefined} />
              <FieldDescription className={length > NOTE_LIMIT ? "text-destructive" : undefined}>{t("staff.verdict.noteCount", { count: length, max: NOTE_LIMIT })}</FieldDescription>
              {touched && bad.text && <FieldError>{t("staff.common.required")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel>{t("staff.verdict.noteLang")}</FieldLabel>
              <ToggleGroup type="single" variant="outline" spacing={0} value={v.lang} onValueChange={(x) => x && setV({ ...v, lang: x })} aria-label={t("staff.verdict.noteLang")}>
                <ToggleGroupItem value="fr">{t("staff.verdict.langFr")}</ToggleGroupItem>
                <ToggleGroupItem value="en">{t("staff.verdict.langEn")}</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <Field data-invalid={(touched && bad.links) || undefined}>
              <FieldLabel htmlFor="note-links">{t("staff.verdict.links")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Textarea id="note-links" rows={2} placeholder="https://" value={v.links} onChange={(e) => setV({ ...v, links: e.target.value })} aria-invalid={(touched && bad.links) || undefined} />
              <FieldDescription>{t("staff.verdict.linksHelp")}</FieldDescription>
              {touched && bad.links && <FieldError>{t("staff.verdict.errors.links")}</FieldError>}
            </Field>
            <Field orientation="horizontal">
              <Checkbox id="note-ai" checked={v.ai_assisted} onCheckedChange={(on) => setV({ ...v, ai_assisted: on === true })} />
              <div className="flex flex-col gap-1">
                <FieldLabel htmlFor="note-ai">{t("staff.evidence.flags.ai_assisted")}</FieldLabel>
                <FieldDescription>{t("staff.notes.aiAssistedHelp")}</FieldDescription>
              </div>
            </Field>
            <Field>
              <FieldLabel htmlFor="note-coi">{t("staff.evidence.conflict")}<span className="font-normal text-muted-foreground">{t("common.optional")}</span></FieldLabel>
              <Textarea id="note-coi" rows={2} maxLength={4000} value={v.conflict_of_interest} onChange={(e) => setV({ ...v, conflict_of_interest: e.target.value })} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <BusyButton type="submit" busy={busy}>{t("staff.notes.submit")}</BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
