/* Badge and affiliation requests from the public form: review the evidence, approve (category, label, expertise) or reject. */
import * as React from "react"
import { ArrowUpRightIcon, CheckIcon, InboxIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"
import { ErrorAlert, Fact, Facts, PAGE_SIZE, Pager, ReasonDialog, SheetBody, TableSkeleton, optionLabel, orNull, useAsync, useErrorText } from "@/components/sources/kit"
import { CategoryLabel, CategorySelect } from "@/components/sources/badges/categories"
import { Account, StatusBadge } from "@/components/sources/badges/shared"
import { badgeRequest, isHttps, type BadgeRequest } from "@/components/sources/badges/model"

type Status = "pending" | "approved" | "rejected"

export function RequestsTab({ onCount }: { onCount?: (n: number) => void }) {
  const { t, f, locale } = useI18n()
  const { can } = useSession()
  const canManage = can("badges:manage")
  const [status, setStatus] = React.useState<Status>("pending")
  const [kind, setKind] = React.useState("all")
  const [page, setPage] = React.useState(0)
  const [selected, setSelected] = React.useState<BadgeRequest | null>(null)
  React.useEffect(() => setPage(0), [status, kind])
  const list = useAsync(async () => (await call<any[]>("GET", "/v1/badges/requests" + qs({ status, kind: kind === "all" ? null : kind, limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE }))).map(badgeRequest), [status, kind, page])
  const rows = list.data?.slice(0, PAGE_SIZE) ?? []
  React.useEffect(() => { if (status === "pending" && kind === "all" && page === 0 && list.data && list.data.length <= PAGE_SIZE) onCount?.(list.data.length) }, [list.data])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup type="single" variant="outline" value={status} onValueChange={(v) => v && setStatus(v as Status)} aria-label={t("sources.badges.fields.status")}>
          {(["pending", "approved", "rejected"] as const).map((s) => <ToggleGroupItem key={s} value={s}>{t(`sources.badges.requestStatus.${s}`)}</ToggleGroupItem>)}
        </ToggleGroup>
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="w-full sm:w-48" aria-label={t("sources.badges.fields.kind")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("sources.badges.allKinds")}</SelectItem>
              <SelectItem value="badge">{t("sources.badges.kinds.badge")}</SelectItem>
              <SelectItem value="affiliation">{t("sources.badges.kinds.affiliation")}</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton />
        : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><InboxIcon /></EmptyMedia>
              <EmptyTitle>{t(`sources.badges.requestsEmpty.${status}.title`)}</EmptyTitle>
              <EmptyDescription>{t(`sources.badges.requestsEmpty.${status}.description`)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sources.badges.fields.account")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("sources.badges.fields.kind")}</TableHead>
                    <TableHead>{t("sources.badges.fields.requested")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.badges.fields.title")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("sources.badges.fields.received")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.public_id} className="cursor-pointer" onClick={() => setSelected(r)}>
                      <TableCell className="h-11 max-w-56">
                        <button type="button" className="block max-w-full text-start underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={(e) => { e.stopPropagation(); setSelected(r) }}><Account a={r.account} /></button>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell"><Badge variant="outline">{t(`sources.badges.kinds.${r.kind}`)}</Badge></TableCell>
                      <TableCell>{r.kind === "badge" ? <CategoryLabel category={r.category} /> : <Account a={r.org} />}</TableCell>
                      <TableCell className="hidden max-w-56 truncate text-muted-foreground md:table-cell">{r.title}</TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell"><time dateTime={r.created_at ?? undefined} title={f.dateTime(r.created_at)}>{f.relative(r.created_at)}</time></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager page={page} hasNext={(list.data?.length ?? 0) > PAGE_SIZE} onPage={setPage} busy={list.loading} />
          </div>
        )}
      <RequestSheet request={selected} canManage={canManage} onClose={() => setSelected(null)} onDecided={() => { setSelected(null); list.reload() }} />
    </div>
  )
}

function RequestSheet({ request, canManage, onClose, onDecided }: { request: BadgeRequest | null; canManage: boolean; onClose: () => void; onDecided: () => void }) {
  const { t, f, locale } = useI18n()
  const [approving, setApproving] = React.useState(false)
  const [rejecting, setRejecting] = React.useState(false)
  const last = React.useRef<BadgeRequest | null>(null)
  if (request) last.current = request
  const r = request ?? last.current
  return (
    <>
      <Sheet open={!!request} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="w-full sm:max-w-lg">
          {r && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-8 text-lg">{t(`sources.badges.requestTitle.${r.kind}`)}</SheetTitle>
                <SheetDescription>{t("sources.badges.requestPrivacy")}</SheetDescription>
                <div className="flex flex-wrap items-center gap-2 pt-1"><StatusBadge status={r.status} group="requestStatus" /></div>
              </SheetHeader>
              <SheetBody>
                <Facts>
                  <Fact label={t("sources.badges.fields.account")}><Account a={r.account} /></Fact>
                  {r.kind === "badge"
                    ? <Fact label={t("sources.badges.fields.requestedCategory")}><CategoryLabel category={r.category} /></Fact>
                    : <Fact label={t("sources.badges.fields.org")}><Account a={r.org} /></Fact>}
                  {r.title && <Fact label={t("sources.badges.fields.title")}>{r.title}</Fact>}
                  <Fact label={t("sources.badges.fields.received")}>{f.dateTime(r.created_at)}</Fact>
                  <Fact label={t("sources.badges.fields.contact")}>{r.contact ?? t("sources.badges.noContact")}</Fact>
                  <Fact label={t("sources.badges.fields.justification")}>{r.justification ? <span className="whitespace-pre-wrap">{r.justification}</span> : t("common.none")}</Fact>
                  <Fact label={t("sources.badges.fields.evidence")}>
                    {r.evidence_urls.length === 0 ? t("common.none") : (
                      <ul className="flex flex-col gap-1">
                        {r.evidence_urls.map((u) => (
                          <li key={u} className="min-w-0">
                            {isHttps(u)
                              ? <a href={u} target="_blank" rel="noreferrer noopener" className="inline-flex max-w-full items-center gap-1 underline underline-offset-4"><span className="truncate">{u}</span><ArrowUpRightIcon className="size-3 shrink-0" aria-hidden="true" /></a>
                              : <span className="break-all text-muted-foreground">{u}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Fact>
                  {r.status !== "pending" && r.decided_by && <Fact label={t("sources.badges.fields.decidedBy")}>{r.decided_by}{r.decided_at ? `, ${f.date(r.decided_at)}` : ""}</Fact>}
                  {r.note && <Fact label={t("sources.badges.fields.note")}>{r.note}</Fact>}
                </Facts>
              </SheetBody>
              {canManage && r.status === "pending" && (
                <SheetFooter className="border-t sm:flex-row">
                  <Button onClick={() => setApproving(true)}><CheckIcon data-icon="inline-start" />{t("sources.badges.approve")}</Button>
                  <Button variant="outline" onClick={() => setRejecting(true)}><XIcon data-icon="inline-start" />{t("sources.badges.reject")}</Button>
                </SheetFooter>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
      {r && canManage && (
        <>
          <ApproveDialog request={r} open={approving} onOpenChange={setApproving} onDone={onDecided} />
          <ReasonDialog open={rejecting} onOpenChange={setRejecting} required={false} title={t("sources.badges.rejectRequestTitle")} description={t("sources.badges.rejectRequestDescription")}
            confirm={t("sources.badges.reject")} fieldLabel={t("sources.badges.fields.note")}
            onSubmit={async (note) => { await call("POST", `/v1/badges/requests/${r.public_id}/reject`, { note: orNull(note) }); toast.success(t("sources.badges.toast.requestRejected")); onDecided() }} />
        </>
      )}
    </>
  )
}

function ApproveDialog({ request, open, onOpenChange, onDone }: { request: BadgeRequest; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const { t } = useI18n()
  const text = useErrorText()
  const [category, setCategory] = React.useState("")
  const [label, setLabel] = React.useState("")
  const [expertise, setExpertise] = React.useState("")
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const uid = React.useId()
  const isBadge = request.kind === "badge"
  React.useEffect(() => { if (open) { setCategory(request.category ?? ""); setLabel(""); setExpertise(""); setNote(""); setError(null) } }, [open, request.public_id])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (isBadge && !category) return
    setBusy(true); setError(null)
    try {
      await call("POST", `/v1/badges/requests/${request.public_id}/approve`, isBadge
        ? { category, label: orNull(label), expertise: category === "expert" ? orNull(expertise) : null, note: orNull(note) }
        : { note: orNull(note) })
      toast.success(t("sources.badges.toast.requestApproved")); onOpenChange(false); onDone()
    } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("sources.badges.approveRequestTitle")}</DialogTitle>
            <DialogDescription>{isBadge ? t("sources.badges.approveBadgeDescription") : t("sources.badges.approveAffiliationDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {isBadge && (
              <>
                <Field>
                  <FieldLabel htmlFor={`${uid}-cat`}>{t("sources.badges.fields.category")}</FieldLabel>
                  <CategorySelect id={`${uid}-cat`} value={category} onChange={setCategory} />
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
              </>
            )}
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor={`${uid}-note`}>{t("sources.badges.fields.note")}<span className="font-normal text-muted-foreground">{t("sources.shared.optionalSuffix")}</span></FieldLabel>
              <Textarea id={`${uid}-note`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} />
              <FieldDescription>{t("sources.badges.noteInternal")}</FieldDescription>
              {error && <FieldError>{error}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy || (isBadge && !category)}>{busy && <Spinner data-icon="inline-start" />}{t("sources.badges.approve")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
