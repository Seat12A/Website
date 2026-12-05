/* Grant a badge by hand (new account) or edit one (PUT /v1/badges/accounts/{p}/{id}, optimistic `version`). */
import * as React from "react"
import { SearchIcon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { orNull, useErrorText } from "@/components/sources/kit"
import { CategorySelect } from "@/components/sources/badges/categories"
import { isHttps, PLATFORMS, type AccountRef, type BadgeRow } from "@/components/sources/badges/model"

export function BadgeFormDialog({ open, onOpenChange, badge, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void
  /** Present: edit it. Absent: grant a badge to a new account. */
  badge?: BadgeRow | null
  onSaved: (account: AccountRef) => void
}) {
  const { t, locale } = useI18n()
  const text = useErrorText()
  const [platform, setPlatform] = React.useState("x")
  const [externalId, setExternalId] = React.useState("")
  const [category, setCategory] = React.useState("")
  const [label, setLabel] = React.useState("")
  const [logo, setLogo] = React.useState("")
  const [expertise, setExpertise] = React.useState("")
  const [note, setNote] = React.useState("")
  const [handle, setHandle] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [touched, setTouched] = React.useState(false)
  const [lookup, setLookup] = React.useState<{ handle: string; busy: boolean; found?: any; error?: string }>({ handle: "", busy: false })
  const uid = React.useId()
  React.useEffect(() => {
    if (!open) return
    setPlatform(badge?.account.platform ?? "x"); setExternalId(badge?.account.external_id ?? ""); setCategory(badge?.category ?? "")
    setLabel(badge?.label ?? ""); setLogo(badge?.logo_url ?? ""); setExpertise(badge?.expertise ?? ""); setNote(badge?.note ?? "")
    setHandle(badge?.account.handle ?? badge?.handle ?? ""); setError(null); setTouched(false); setLookup({ handle: "", busy: false })
  }, [open, badge?.public_id, badge?.version])
  const bad = { id: !externalId.trim(), category: !category, logo: !!logo.trim() && !isHttps(logo.trim()) }

  async function find() {
    const h = lookup.handle.trim().replace(/^@/, "")
    if (!h) return
    setLookup((l) => ({ ...l, busy: true, found: undefined, error: undefined }))
    try { const found = await call("GET", `/v1/badges/resolve/x/${encodeURIComponent(h)}`); setLookup((l) => ({ ...l, busy: false, found })) }
    catch (err) { setLookup((l) => ({ ...l, busy: false, error: text(err) })) }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTouched(true)
    if (Object.values(bad).some(Boolean)) return
    setBusy(true); setError(null)
    const acct = { platform, external_id: externalId.trim() }
    try {
      await call("PUT", `/v1/badges/accounts/${encodeURIComponent(acct.platform)}/${encodeURIComponent(acct.external_id)}`, {
        category, label: orNull(label), logo_url: orNull(logo), note: orNull(note), handle: orNull(handle),
        ...(category === "expert" ? { expertise: expertise.trim() } : {}),
        ...(badge ? { version: badge.version } : {}),
      })
      toast.success(badge ? t("sources.badges.toast.updated") : t("sources.badges.toast.granted"))
      onSaved(acct); onOpenChange(false)
    } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{badge ? t("sources.badges.editTitle") : t("sources.badges.grantTitle")}</DialogTitle>
            <DialogDescription>{badge ? t("sources.badges.editDescription") : t("sources.badges.grantDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {!badge && (
              <>
                <Field>
                  <FieldLabel htmlFor={`${uid}-platform`}>{t("sources.badges.fields.platform")}</FieldLabel>
                  <Select value={platform} onValueChange={setPlatform}>
                    <SelectTrigger id={`${uid}-platform`} className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectGroup>{PLATFORMS.map((p) => <SelectItem key={p} value={p}>{valueLabel(t, locale, "platforms", p)}</SelectItem>)}</SelectGroup></SelectContent>
                  </Select>
                </Field>
                <Field data-invalid={touched && bad.id || undefined}>
                  <FieldLabel htmlFor={`${uid}-id`}>{t("sources.badges.fields.nativeId")}</FieldLabel>
                  <Input id={`${uid}-id`} value={externalId} onChange={(e) => setExternalId(e.target.value)} maxLength={256} autoComplete="off" className="tabular-nums" aria-invalid={touched && bad.id || undefined} />
                  <FieldDescription>{t("sources.badges.nativeIdHelp")}</FieldDescription>
                </Field>
                {platform === "x" && (
                  <Field>
                    <FieldLabel htmlFor={`${uid}-find`}>{t("sources.badges.findId")}</FieldLabel>
                    <div className="flex gap-2">
                      <Input id={`${uid}-find`} value={lookup.handle} onChange={(e) => setLookup({ handle: e.target.value, busy: false })} placeholder="@" autoComplete="off" />
                      <Button type="button" variant="outline" disabled={lookup.busy || !lookup.handle.trim()} onClick={find}>
                        {lookup.busy ? <Spinner data-icon="inline-start" /> : <SearchIcon data-icon="inline-start" />}{t("sources.badges.findIdAction")}
                      </Button>
                    </div>
                    <FieldDescription>{t("sources.badges.findIdHelp")}</FieldDescription>
                    {lookup.error && <FieldError>{lookup.error}</FieldError>}
                    {lookup.found && (
                      <Alert>
                        <AlertDescription className="flex flex-col gap-2">
                          <span>{t("sources.badges.found", { name: lookup.found.display_name ?? "", id: lookup.found.external_id, verified: lookup.found.verified_type ?? t("common.unknown") })}</span>
                          <Button type="button" size="sm" className="w-fit" onClick={() => { setExternalId(String(lookup.found.external_id)); setHandle(lookup.found.handle ?? lookup.handle); if (!label) setLabel(lookup.found.display_name ?? "") }}>{t("sources.badges.useId")}</Button>
                        </AlertDescription>
                      </Alert>
                    )}
                  </Field>
                )}
              </>
            )}
            <Field data-invalid={touched && bad.category || undefined}>
              <FieldLabel htmlFor={`${uid}-cat`}>{t("sources.badges.fields.category")}</FieldLabel>
              <CategorySelect id={`${uid}-cat`} value={category} onChange={setCategory} invalid={touched && bad.category} />
              <FieldDescription>{t("sources.badges.categoryRule")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-label`}>{t("sources.badges.fields.label")}</FieldLabel>
              <Input id={`${uid}-label`} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} autoComplete="off" />
              <FieldDescription>{t("sources.badges.labelHelp")}</FieldDescription>
            </Field>
            {category === "expert" && (
              <Field>
                <FieldLabel htmlFor={`${uid}-exp`}>{t("sources.badges.fields.expertise")}</FieldLabel>
                <Input id={`${uid}-exp`} value={expertise} onChange={(e) => setExpertise(e.target.value)} maxLength={120} autoComplete="off" />
                <FieldDescription>{t("sources.badges.expertiseHelp")}</FieldDescription>
              </Field>
            )}
            <Field data-invalid={touched && bad.logo || undefined}>
              <FieldLabel htmlFor={`${uid}-logo`}>{t("sources.badges.fields.logo")}</FieldLabel>
              <Input id={`${uid}-logo`} value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="https://" maxLength={2048} aria-invalid={touched && bad.logo || undefined} />
              <FieldDescription>{t("sources.badges.logoHelp")}</FieldDescription>
              {touched && bad.logo && <FieldError>{t("sources.badges.logoInvalid")}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-handle`}>{t("sources.badges.fields.storedHandle")}</FieldLabel>
              <Input id={`${uid}-handle`} value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={100} autoComplete="off" />
              <FieldDescription>{t("sources.badges.handleInfo")}</FieldDescription>
            </Field>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor={`${uid}-note`}>{t("sources.badges.fields.note")}</FieldLabel>
              <Textarea id={`${uid}-note`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} />
              <FieldDescription>{t("sources.badges.noteInternal")}</FieldDescription>
              {error && <FieldError>{error}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{badge ? t("common.save") : t("sources.badges.grant")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
