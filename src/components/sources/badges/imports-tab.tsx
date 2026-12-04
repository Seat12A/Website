/* Wikidata imports: the last run per scope, and a button to start one now (a hangar running the badges service is needed). */
import * as React from "react"
import { DownloadCloudIcon, PlayIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { ErrorAlert, TableSkeleton, optionLabel, toList, useAsync, useErrorText } from "@/components/sources/kit"
import type { ImportRun } from "@/components/sources/badges/model"

export function ImportsTab() {
  const { t, f, locale } = useI18n()
  const text = useErrorText()
  const { can } = useSession()
  const canManage = can("badges:manage")
  const list = useAsync(() => call<ImportRun[]>("GET", "/v1/badges/imports"), [])
  const [open, setOpen] = React.useState(false)
  const [scopes, setScopes] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const id = React.useId()
  React.useEffect(() => { if (open) { setScopes(""); setError(null) } }, [open])
  const bad = toList(scopes).filter((s) => s !== "intl" && !/^Q[1-9]\d*$/.test(s))

  async function start(e: React.FormEvent) {
    e.preventDefault()
    if (bad.length) return
    setBusy(true); setError(null)
    try {
      const l = toList(scopes)
      await call("POST", "/v1/badges/imports/wikidata", l.length ? { scopes: l } : {})
      toast.success(t("sources.badges.toast.importRequested")); setOpen(false); window.setTimeout(list.reload, 1500)
    } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }
  const startButton = canManage && <Button onClick={() => setOpen(true)}><PlayIcon data-icon="inline-start" />{t("sources.badges.startImport")}</Button>

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-prose text-sm text-muted-foreground">{t("sources.badges.importsHelp")}</p>
        {startButton}
      </div>
      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton rows={4} />
        : list.data.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><DownloadCloudIcon /></EmptyMedia>
              <EmptyTitle>{t("sources.badges.importsEmptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("sources.badges.importsEmptyDescription")}</EmptyDescription>
            </EmptyHeader>
            {canManage && <EmptyContent>{startButton}</EmptyContent>}
          </Empty>
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("sources.badges.fields.scope")}</TableHead>
                  <TableHead>{t("sources.badges.fields.status")}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t("sources.badges.fields.started")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("sources.badges.fields.finished")}</TableHead>
                  <TableHead className="hidden text-end md:table-cell">{t("sources.badges.fields.batches")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((r) => (
                  <TableRow key={r.scope}>
                    <TableCell className="h-11 font-medium">{r.scope === "intl" ? t("sources.badges.scopeIntl") : r.scope}</TableCell>
                    <TableCell>
                      <Badge variant={r.error || r.status === "failed" ? "destructive" : r.status === "done" || r.status === "completed" ? "secondary" : "outline"}>{optionLabel(t, locale, "badges.importStatus", r.status)}</Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell" title={f.dateTime(r.started_at ?? r.created_at)}>{f.relative(r.started_at ?? r.created_at)}</TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{r.finished_at ? f.relative(r.finished_at) : ""}</TableCell>
                    <TableCell className="hidden text-end tabular-nums md:table-cell">{r.batches_total != null ? `${r.batches_done ?? 0} / ${r.batches_total}` : ""}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <form className="contents" onSubmit={start}>
            <DialogHeader>
              <DialogTitle>{t("sources.badges.startImport")}</DialogTitle>
              <DialogDescription>{t("sources.badges.startImportDescription")}</DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field data-invalid={bad.length > 0 || !!error || undefined}>
                <FieldLabel htmlFor={id}>{t("sources.badges.fields.scopes")}<span className="font-normal text-muted-foreground">{t("sources.shared.optionalSuffix")}</span></FieldLabel>
                <Input id={id} value={scopes} onChange={(e) => setScopes(e.target.value)} placeholder="Q142, intl" autoComplete="off" aria-invalid={bad.length > 0 || undefined} />
                <FieldDescription>{t("sources.badges.scopesHelp")}</FieldDescription>
                {bad.length > 0 && <FieldError>{t("sources.badges.scopesInvalid", { scopes: bad.join(", ") })}</FieldError>}
                {error && <FieldError>{error}</FieldError>}
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={busy || bad.length > 0}>{busy && <Spinner data-icon="inline-start" />}{t("sources.badges.startImportConfirm")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
