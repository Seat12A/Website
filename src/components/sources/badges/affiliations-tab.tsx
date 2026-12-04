/* Affiliations between accounts and organisations: validate, reconfirm, reject, revoke, make primary, create. */
import * as React from "react"
import { CheckIcon, LinkIcon, MoreHorizontalIcon, PlusIcon, RefreshCwIcon, StarIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call, qs } from "@/lib/tower-browser"
import { ErrorAlert, PAGE_SIZE, Pager, ReasonDialog, TableSkeleton, orNull, useAsync, useErrorText } from "@/components/sources/kit"
import { Account, StatusBadge } from "@/components/sources/badges/shared"
import { affiliation, AFFILIATION_STATUSES, PLATFORMS, type Affiliation } from "@/components/sources/badges/model"

export function AffiliationsTab() {
  const { t, f } = useI18n()
  const text = useErrorText()
  const { can } = useSession()
  const canManage = can("badges:manage")
  const [status, setStatus] = React.useState("all")
  const [page, setPage] = React.useState(0)
  const [creating, setCreating] = React.useState(false)
  const [dialog, setDialog] = React.useState<{ kind: "reject" | "revoke"; a: Affiliation } | null>(null)
  React.useEffect(() => setPage(0), [status])
  const list = useAsync(async () => (await call<any[]>("GET", "/v1/badges/affiliations" + qs({ status: status === "all" ? null : status, limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE }))).map(affiliation), [status, page])
  const rows = list.data?.slice(0, PAGE_SIZE) ?? []

  async function act(a: Affiliation, verb: "validate" | "reconfirm" | "primary", done: string) {
    try { await call("POST", `/v1/badges/affiliations/${a.public_id}/${verb}`); toast.success(t(done)); list.reload() } catch (err) { toast.error(text(err)) }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full sm:w-48" aria-label={t("sources.badges.fields.status")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("sources.badges.allStatuses")}</SelectItem>
              {AFFILIATION_STATUSES.map((s) => <SelectItem key={s} value={s}>{t(`sources.badges.affiliationStatus.${s}`)}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        {canManage && <Button className="sm:ml-auto" onClick={() => setCreating(true)}><PlusIcon data-icon="inline-start" />{t("sources.badges.addAffiliation")}</Button>}
      </div>
      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton />
        : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><LinkIcon /></EmptyMedia>
              <EmptyTitle>{t("sources.badges.affiliationsEmptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("sources.badges.affiliationsEmptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sources.badges.fields.member")}</TableHead>
                    <TableHead>{t("sources.badges.fields.org")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.badges.fields.title")}</TableHead>
                    <TableHead>{t("sources.badges.fields.status")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("sources.badges.fields.expires")}</TableHead>
                    {canManage && <TableHead className="w-10"><span className="sr-only">{t("common.more")}</span></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((a) => (
                    <TableRow key={a.public_id}>
                      <TableCell className="h-11 max-w-48"><Account a={a.member} /></TableCell>
                      <TableCell className="max-w-48"><Account a={a.org} /></TableCell>
                      <TableCell className="hidden max-w-48 truncate text-muted-foreground md:table-cell">{a.title}</TableCell>
                      <TableCell>
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={a.status} group="affiliationStatus" />
                          {a.is_primary && <Badge variant="outline"><StarIcon data-icon="inline-start" />{t("sources.badges.primary")}</Badge>}
                        </span>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{a.expires_at ? f.date(a.expires_at) : ""}</TableCell>
                      {canManage && (
                        <TableCell>
                          {(a.status === "pending" || a.status === "active" || a.status === "expired") && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={t("common.more")}><MoreHorizontalIcon /></Button></DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuGroup>
                                  {(a.status === "pending" || a.status === "expired") && <DropdownMenuItem onSelect={() => act(a, "validate", "sources.badges.toast.validated")}><CheckIcon />{t("sources.badges.validate")}</DropdownMenuItem>}
                                  {a.status === "active" && <DropdownMenuItem onSelect={() => act(a, "reconfirm", "sources.badges.toast.reconfirmed")}><RefreshCwIcon />{t("sources.badges.reconfirm")}</DropdownMenuItem>}
                                  {a.status === "active" && !a.is_primary && <DropdownMenuItem onSelect={() => act(a, "primary", "sources.badges.toast.primary")}><StarIcon />{t("sources.badges.makePrimary")}</DropdownMenuItem>}
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuGroup>
                                  {a.status === "pending" && <DropdownMenuItem onSelect={() => setDialog({ kind: "reject", a })}><XIcon />{t("sources.badges.reject")}</DropdownMenuItem>}
                                  {a.status === "active" && <DropdownMenuItem variant="destructive" onSelect={() => setDialog({ kind: "revoke", a })}><XIcon />{t("sources.badges.revokeAffiliation")}</DropdownMenuItem>}
                                </DropdownMenuGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager page={page} hasNext={(list.data?.length ?? 0) > PAGE_SIZE} onPage={setPage} busy={list.loading} />
          </div>
        )}
      {canManage && <CreateDialog open={creating} onOpenChange={setCreating} onDone={() => { setStatus("all"); setPage(0); list.reload() }} />}
      {dialog && (
        <ReasonDialog open onOpenChange={(o) => !o && setDialog(null)} required={false} destructive={dialog.kind === "revoke"}
          title={dialog.kind === "revoke" ? t("sources.badges.revokeAffiliationTitle") : t("sources.badges.rejectAffiliationTitle")}
          description={dialog.kind === "revoke" ? t("sources.badges.revokeAffiliationDescription") : t("sources.badges.rejectAffiliationDescription")}
          confirm={dialog.kind === "revoke" ? t("sources.badges.revokeAffiliation") : t("sources.badges.reject")}
          onSubmit={async (reason) => {
            await call("POST", `/v1/badges/affiliations/${dialog.a.public_id}/${dialog.kind}`, { reason: orNull(reason) })
            toast.success(dialog.kind === "revoke" ? t("sources.badges.toast.affiliationRevoked") : t("sources.badges.toast.affiliationRejected")); list.reload()
          }} />
      )}
    </div>
  )
}

function CreateDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const { t, locale } = useI18n()
  const text = useErrorText()
  const [mp, setMp] = React.useState("x"); const [mid, setMid] = React.useState("")
  const [op, setOp] = React.useState("x"); const [oid, setOid] = React.useState("")
  const [title, setTitle] = React.useState(""); const [now, setNow] = React.useState(true)
  const [busy, setBusy] = React.useState(false); const [error, setError] = React.useState<string | null>(null); const [touched, setTouched] = React.useState(false)
  const uid = React.useId()
  React.useEffect(() => { if (open) { setMp("x"); setMid(""); setOp("x"); setOid(""); setTitle(""); setNow(true); setError(null); setTouched(false) } }, [open])
  const platformSelect = (id: string, v: string, set: (x: string) => void) => (
    <Select value={v} onValueChange={set}>
      <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent><SelectGroup>{PLATFORMS.map((p) => <SelectItem key={p} value={p}>{valueLabel(t, locale, "platforms", p)}</SelectItem>)}</SelectGroup></SelectContent>
    </Select>
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTouched(true)
    if (!mid.trim() || !oid.trim()) return
    setBusy(true); setError(null)
    try {
      await call("POST", "/v1/badges/affiliations", { member: { platform: mp, external_id: mid.trim() }, org: { platform: op, external_id: oid.trim() }, title: orNull(title), validate_now: now })
      toast.success(t("sources.badges.toast.affiliationCreated")); onOpenChange(false); onDone()
    } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("sources.badges.addAffiliation")}</DialogTitle>
            <DialogDescription>{t("sources.badges.addAffiliationDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field><FieldLabel htmlFor={`${uid}-mp`}>{t("sources.badges.fields.memberPlatform")}</FieldLabel>{platformSelect(`${uid}-mp`, mp, setMp)}</Field>
            <Field data-invalid={touched && !mid.trim() || undefined}>
              <FieldLabel htmlFor={`${uid}-mid`}>{t("sources.badges.fields.memberId")}</FieldLabel>
              <Input id={`${uid}-mid`} value={mid} onChange={(e) => setMid(e.target.value)} maxLength={256} autoComplete="off" className="tabular-nums" aria-invalid={touched && !mid.trim() || undefined} />
            </Field>
            <Field><FieldLabel htmlFor={`${uid}-op`}>{t("sources.badges.fields.orgPlatform")}</FieldLabel>{platformSelect(`${uid}-op`, op, setOp)}</Field>
            <Field data-invalid={touched && !oid.trim() || undefined}>
              <FieldLabel htmlFor={`${uid}-oid`}>{t("sources.badges.fields.orgId")}</FieldLabel>
              <Input id={`${uid}-oid`} value={oid} onChange={(e) => setOid(e.target.value)} maxLength={256} autoComplete="off" className="tabular-nums" aria-invalid={touched && !oid.trim() || undefined} />
              <FieldDescription>{t("sources.badges.orgIdHelp")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-title`}>{t("sources.badges.fields.title")}</FieldLabel>
              <Input id={`${uid}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoComplete="off" />
            </Field>
            <Field orientation="horizontal">
              <Switch id={`${uid}-now`} checked={now} onCheckedChange={setNow} />
              <FieldLabel htmlFor={`${uid}-now`}>{t("sources.badges.validateNow")}</FieldLabel>
            </Field>
            <FieldDescription>{t("sources.badges.validateNowHelp")}</FieldDescription>
            {error && <Field data-invalid><FieldError>{error}</FieldError></Field>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("sources.badges.createAffiliation")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
