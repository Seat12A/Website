/* The two moderator actions that need words: hide a message (public reason) and close the discussion (until, reason). */
import * as React from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/react"
import { errorMessage } from "@/lib/errors"

const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10) }

export function HideDialog({ open, onOpenChange, onSubmit }: {
  open: boolean; onOpenChange: (o: boolean) => void; onSubmit: (reason: string) => Promise<void>
}) {
  const { t, f, locale } = useI18n()
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [problem, setProblem] = React.useState<string | null>(null)
  React.useEffect(() => { if (!open) { setReason(""); setProblem(null) } }, [open])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form className="flex flex-col gap-6" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setProblem(null)
          try { await onSubmit(reason.trim()); onOpenChange(false) } catch (err) { setProblem(errorMessage(err, t, locale, f)) } finally { setBusy(false) }
        }}>
          <DialogHeader>
            <DialogTitle>{t("discussion.hideTitle")}</DialogTitle>
            <DialogDescription>{t("discussion.hideDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={problem ? true : undefined}>
              <FieldLabel htmlFor="hide-reason">{t("discussion.publicReason")}</FieldLabel>
              <Input id="hide-reason" maxLength={1000} required autoFocus value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={problem ? true : undefined} />
              {problem && <FieldError>{problem}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy || !reason.trim()}>{busy && <Spinner data-icon="inline-start" />}{t("discussion.hide")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function CloseDialog({ open, onOpenChange, onSubmit }: {
  open: boolean; onOpenChange: (o: boolean) => void; onSubmit: (reason: string, until: string) => Promise<void>
}) {
  const { t, f, locale } = useI18n()
  const [reason, setReason] = React.useState("")
  const [until, setUntil] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [problem, setProblem] = React.useState<string | null>(null)
  React.useEffect(() => { if (!open) { setReason(""); setUntil(""); setProblem(null) } }, [open])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form className="flex flex-col gap-6" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setProblem(null)
          try { await onSubmit(reason.trim(), until); onOpenChange(false) } catch (err) { setProblem(errorMessage(err, t, locale, f)) } finally { setBusy(false) }
        }}>
          <DialogHeader>
            <DialogTitle>{t("discussion.closeTitle")}</DialogTitle>
            <DialogDescription>{t("discussion.closeDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="close-until">{t("discussion.closeUntil")} <span className="font-normal text-muted-foreground">({t("common.optional")})</span></FieldLabel>
              <Input id="close-until" type="date" min={day(1)} max={day(365)} value={until} onChange={(e) => setUntil(e.target.value)} className="w-fit" />
              <FieldDescription>{t("discussion.closeUntilHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={problem ? true : undefined}>
              <FieldLabel htmlFor="close-reason">{t("discussion.shownReason")} <span className="font-normal text-muted-foreground">({t("common.optional")})</span></FieldLabel>
              <Input id="close-reason" maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={problem ? true : undefined} />
              {problem && <FieldError>{problem}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("discussion.close")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
