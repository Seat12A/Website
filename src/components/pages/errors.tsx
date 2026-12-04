/* /exploitation/erreurs: errors stored by Tower, grouped by fingerprint (GET /v1/errors, errors:read; resolve: errors:manage). */
import * as React from "react"
import { CheckCheckIcon, RotateCcwIcon } from "lucide-react"
import { toast } from "sonner"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { LoadError, PageGate, PageSkeleton } from "@/components/admin/guard"
import type { ErrorCode, ErrorDetail, ErrorReport } from "@/components/admin/types"
import { useAdminError, useLoad } from "@/components/admin/use-load"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"

export function ErrorsPage(props: PageProps) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="errors" breadcrumb={[{ key: "nav.errors" }]}>
      <Errors />
    </AppShell>
  )
}

function Errors() {
  const { t } = useI18n()
  return (
    <PageBody wide>
      <PageHeader title={t("admin.errors.title")} description={t("admin.errors.description")} />
      <PageGate permission="errors:read"><ErrorList /></PageGate>
    </PageBody>
  )
}

function SeverityBadge({ severity }: { severity: string }) {
  const { t } = useI18n()
  return <Badge variant={severity === "error" || severity === "critical" ? "destructive" : severity === "warning" ? "outline" : "secondary"}>{t(`admin.errors.severity.${severity}`)}</Badge>
}

function ErrorList() {
  const { t, f } = useI18n()
  const [resolved, setResolved] = React.useState(false)
  const [code, setCode] = React.useState("all")
  const [open, setOpen] = React.useState<string | null>(null)
  const catalog = useLoad(() => call<ErrorCode[]>("GET", "/v1/errors/catalog"), [])
  const list = useLoad(() => call<ErrorReport[]>("GET", `/v1/errors${qs({ include_resolved: resolved, code: code === "all" ? null : code, limit: 100 })}`), [resolved, code])
  const stored = (catalog.data ?? []).filter((c) => c.store).sort((a, b) => a.code.localeCompare(b.code))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select value={code} onValueChange={setCode}>
          <SelectTrigger className="sm:w-72" aria-label={t("admin.errors.filterCode")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("admin.errors.allCodes")}</SelectItem>
              {stored.map((c) => <SelectItem key={c.code} value={c.code}><span className="font-mono text-xs">{c.code}</span><span className="truncate text-muted-foreground">{c.title}</span></SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Field orientation="horizontal" className="w-fit items-center">
          <Switch id="include-resolved" checked={resolved} onCheckedChange={setResolved} />
          <FieldLabel htmlFor="include-resolved">{t("admin.errors.includeResolved")}</FieldLabel>
        </Field>
        {list.data && <p className="text-sm text-muted-foreground tabular-nums sm:ml-auto">{t("common.results", { count: list.data.length })}</p>}
      </div>

      {list.error ? <LoadError error={list.error} onRetry={list.reload} />
        : !list.data ? <PageSkeleton />
        : list.data.length === 0 ? (
          <Empty className="border">
            <EmptyHeader><EmptyTitle>{t("admin.errors.emptyTitle")}</EmptyTitle><EmptyDescription>{t("admin.errors.emptyDescription")}</EmptyDescription></EmptyHeader>
          </Empty>
        ) : (
          <div className="rounded-2xl border">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-background">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("admin.errors.columns.error")}</TableHead>
                  <TableHead>{t("admin.errors.columns.severity")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("admin.errors.columns.process")}</TableHead>
                  <TableHead className="text-right">{t("admin.errors.columns.occurrences")}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t("admin.errors.columns.lastSeen")}</TableHead>
                  <TableHead>{t("admin.errors.columns.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((e) => (
                  <TableRow key={e.fingerprint} className="cursor-pointer" onClick={() => setOpen(e.fingerprint)}>
                    <TableCell className="max-w-72">
                      <button type="button" className="flex min-w-0 flex-col text-left focus-visible:outline-none [&:focus-visible>span:first-child]:underline" onClick={(ev) => { ev.stopPropagation(); setOpen(e.fingerprint) }}>
                        <span className="truncate font-medium underline-offset-4 hover:underline">{e.title}</span>
                        <span className="font-mono text-xs text-muted-foreground">{e.code}</span>
                      </button>
                    </TableCell>
                    <TableCell><SeverityBadge severity={e.severity} /></TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{e.process}</TableCell>
                    <TableCell className="text-right tabular-nums">{f.number(e.occurrences)}</TableCell>
                    <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell" title={f.dateTime(e.last_seen)}>{f.relative(e.last_seen)}</TableCell>
                    <TableCell>{e.resolved_at ? <Badge variant="secondary"><CheckCheckIcon data-icon="inline-start" />{t("admin.errors.resolved")}</Badge> : <Badge variant="outline">{t("admin.errors.open")}</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      <ErrorSheet fingerprint={open} onClose={() => setOpen(null)} onResolved={list.reload} />
    </div>
  )
}

function ErrorSheet({ fingerprint, onClose, onResolved }: { fingerprint: string | null; onClose: () => void; onResolved: () => void }) {
  const { t, f } = useI18n()
  const message = useAdminError()
  const { has } = useSession()
  const [detail, setDetail] = React.useState<ErrorDetail | null>(null)
  const [error, setError] = React.useState<unknown>(null)
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const load = React.useCallback(() => {
    if (!fingerprint) return
    setDetail(null); setError(null); setNote(""); setFormError(null)
    call<ErrorDetail>("GET", `/v1/errors/${encodeURIComponent(fingerprint)}`).then(setDetail, setError)
  }, [fingerprint])
  React.useEffect(load, [load])

  async function resolve() {
    if (!detail) return
    setBusy(true); setFormError(null)
    try {
      const next = await call<ErrorReport>("POST", `/v1/errors/${encodeURIComponent(detail.fingerprint)}/resolve`, note.trim() ? { note: note.trim() } : {})
      setDetail({ ...detail, ...next }); toast.success(t("admin.errors.resolvedToast")); onResolved()
    } catch (e) { setFormError(message(e)) } finally { setBusy(false) }
  }

  const rows: [string, React.ReactNode][] = detail ? [
    [t("admin.errors.fields.process"), detail.process],
    [t("admin.errors.fields.location"), detail.location && <span className="font-mono text-xs">{detail.location}</span>],
    [t("admin.errors.fields.exception"), detail.exception_type && <span className="font-mono text-xs">{detail.exception_type}</span>],
    [t("admin.errors.columns.occurrences"), f.number(detail.occurrences)],
    [t("admin.errors.fields.firstSeen"), f.dateTime(detail.first_seen)],
    [t("admin.errors.columns.lastSeen"), f.dateTime(detail.last_seen)],
    [t("admin.errors.fields.retryable"), t(detail.retryable ? "admin.errors.yes" : "admin.errors.no")],
  ] : []
  const context = detail && Object.keys(detail.last_context ?? {}).length ? JSON.stringify(detail.last_context, null, 2) : null

  return (
    <Sheet open={!!fingerprint} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{detail?.title ?? t("admin.errors.sheetTitle")}</SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-2">
            {detail ? <><span className="font-mono">{detail.code}</span><SeverityBadge severity={detail.severity} /></> : t("common.loading")}
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-6 px-4 pb-6">
            {error ? <LoadError error={error} onRetry={load} />
              : !detail ? <div className="flex flex-col gap-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" /></div>
              : (
                <>
                  {detail.hint && <Alert><AlertTitle>{t("admin.errors.hint")}</AlertTitle><AlertDescription>{detail.hint}</AlertDescription></Alert>}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
                  </dl>
                  {detail.last_message && (
                    <div className="flex flex-col gap-2"><h3 className="text-sm font-semibold">{t("admin.errors.lastMessage")}</h3><p className="text-sm break-words">{detail.last_message}</p></div>
                  )}
                  {context && (
                    <div className="flex flex-col gap-2"><h3 className="text-sm font-semibold">{t("admin.errors.context")}</h3><pre className="max-w-full overflow-x-auto rounded-2xl bg-muted p-3 font-mono text-xs leading-relaxed">{context}</pre></div>
                  )}
                  <div className="flex flex-col gap-2">
                    <h3 className="text-sm font-semibold">{t("admin.errors.trace")}</h3>
                    {detail.last_traceback
                      ? <pre className="max-w-full overflow-x-auto rounded-2xl bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre">{detail.last_traceback}</pre>
                      : <p className="text-sm text-muted-foreground">{t("admin.errors.noTrace")}</p>}
                  </div>
                  <Separator />
                  {detail.resolved_at ? (
                    <Alert><CheckCheckIcon /><AlertTitle>{t("admin.errors.resolvedOn", { date: f.dateTime(detail.resolved_at) })}</AlertTitle>
                      <AlertDescription>{detail.resolution_note || t("admin.errors.noNote")}</AlertDescription></Alert>
                  ) : has("errors:manage") ? (
                    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void resolve() }}>
                      <Field data-invalid={!!formError || undefined}>
                        <FieldLabel htmlFor="resolve-note">{t("admin.errors.note")}</FieldLabel>
                        <Textarea id="resolve-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("admin.errors.notePlaceholder")} aria-invalid={!!formError || undefined} />
                        <FieldDescription>{t("admin.errors.noteHint")}</FieldDescription>
                        {formError && <FieldError>{formError}</FieldError>}
                      </Field>
                      <Button type="submit" className="w-fit" disabled={busy}>{busy ? <Spinner data-icon="inline-start" /> : <RotateCcwIcon data-icon="inline-start" />}{t("admin.errors.resolve")}</Button>
                    </form>
                  ) : null}
                </>
              )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
