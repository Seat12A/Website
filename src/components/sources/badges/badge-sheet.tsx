/* One account's badge: the line, its history, organisation keys, and the team's actions (edit, revoke, block, unblock). */
import * as React from "react"
import { ArrowUpRightIcon, BanIcon, CheckIcon, CopyIcon, KeyRoundIcon, PencilIcon, PlusIcon, ShieldOffIcon, UndoIcon } from "lucide-react"
import { toast } from "sonner"
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { ErrorAlert, Fact, Facts, ReasonDialog, SectionTitle, SheetBody, optionLabel, orNull, useAsync, useErrorText, wikidataUrl } from "@/components/sources/kit"
import { CategoryLabel } from "@/components/sources/badges/categories"
import { BadgeFormDialog } from "@/components/sources/badges/badge-form"
import { StatusBadge } from "@/components/sources/badges/shared"
import { AFFILIABLE, badgeRow, isHttps, type AccountRef, type BadgeRow, type HistoryEvent, type OrgKey } from "@/components/sources/badges/model"

const path = (a: AccountRef) => `/v1/badges/accounts/${encodeURIComponent(a.platform)}/${encodeURIComponent(a.external_id)}`

export function BadgeSheet({ account, onClose, onChanged }: { account: AccountRef | null; onClose: () => void; onChanged: () => void }) {
  const { t, f, locale } = useI18n()
  const text = useErrorText()
  const { can } = useSession()
  const canManage = can("badges:manage")
  const last = React.useRef<AccountRef | null>(null)
  if (account) last.current = account
  const a = account ?? last.current
  const [editing, setEditing] = React.useState(false)
  const [action, setAction] = React.useState<"revoke" | "block" | "unblock" | null>(null)
  const [keyDialog, setKeyDialog] = React.useState(false)
  const [token, setToken] = React.useState<string | null>(null)
  const [revokeKey, setRevokeKey] = React.useState<OrgKey | null>(null)

  const row = useAsync(async () => badgeRow(await call("GET", `${path(a!)}/badge`)), [a?.platform, a?.external_id], !!account)
  const history = useAsync(() => call<HistoryEvent[]>("GET", `${path(a!)}/history?limit=100`), [a?.platform, a?.external_id, row.data?.version, row.data?.status], !!account)
  const affiliable = !!row.data && AFFILIABLE.includes(row.data.category ?? "")
  const keys = useAsync(() => call<OrgKey[]>("GET", `${path(a!)}/org-keys`), [a?.platform, a?.external_id, affiliable], !!account && affiliable)
  const b = row.data
  const changed = () => { row.reload(); onChanged() }

  return (
    <>
      <Sheet open={!!account} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="pr-8 text-lg">{b?.label ?? a?.label ?? a?.external_id}</SheetTitle>
            <SheetDescription className="tabular-nums">{a && `${valueLabel(t, locale, "platforms", a.platform)} ${a.external_id}`}</SheetDescription>
            {b && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge status={b.status} group="status" />
                {b.status === "active" && <Badge variant="outline"><CategoryLabel category={b.category} /></Badge>}
                <Badge variant="outline">{optionLabel(t, locale, "badges.sources", b.source)}</Badge>
              </div>
            )}
          </SheetHeader>
          <SheetBody>
            {row.error && !b ? <ErrorAlert error={row.error} onRetry={row.reload} />
              : !b ? <div className="flex flex-col gap-2"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-6 w-full" /><Skeleton className="h-6 w-1/2" /></div>
              : (
                <>
                  <Facts>
                    <Fact label={t("sources.badges.fields.nativeId")}><span className="tabular-nums">{b.account.external_id}</span></Fact>
                    <Fact label={t("sources.badges.fields.platform")}>{valueLabel(t, locale, "platforms", b.account.platform)}</Fact>
                    <Fact label={t("sources.badges.fields.category")}><CategoryLabel category={b.category} /></Fact>
                    <Fact label={t("sources.badges.fields.label")}>{b.label ?? t("common.none")}</Fact>
                    {b.category === "expert" && <Fact label={t("sources.badges.fields.expertise")}>{b.expertise ?? t("common.none")}</Fact>}
                    <Fact label={t("sources.badges.fields.logo")}>
                      {b.logo_url && isHttps(b.logo_url) ? <img src={b.logo_url} alt="" className="size-6 rounded-sm" /> : t("common.none")}
                    </Fact>
                    <Fact label={t("sources.badges.fields.wikidata")}>
                      {b.wikidata_qid ? <a href={wikidataUrl(b.wikidata_qid)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">{b.wikidata_qid}<ArrowUpRightIcon className="size-3" aria-hidden="true" /></a> : t("common.none")}
                    </Fact>
                    <Fact label={t("sources.badges.fields.storedHandle")}>{b.account.handle ?? b.handle ?? t("common.none")}</Fact>
                    <Fact label={t("sources.badges.fields.note")}>{b.note ?? t("common.none")}</Fact>
                    {b.granted_by && <Fact label={t("sources.badges.fields.grantedBy")}>{b.granted_by}</Fact>}
                    {b.status !== "active" && (b.ended_by || b.end_reason) && (
                      <Fact label={t("sources.badges.fields.endedBy")}>{[b.ended_by, b.end_reason].filter(Boolean).join(": ")}</Fact>
                    )}
                    <Fact label={t("sources.badges.fields.version")}><span className="tabular-nums">{b.version}</span></Fact>
                    {(b.updated_at ?? b.granted_at) && <Fact label={t("sources.badges.fields.updated")}>{f.dateTime(b.updated_at ?? b.granted_at)}</Fact>}
                  </Facts>
                  {b.status === "blocked" && <Alert><AlertDescription>{t("sources.badges.blockedNote")}</AlertDescription></Alert>}

                  {affiliable && (
                    <>
                      <Separator />
                      <section className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <SectionTitle>{t("sources.badges.orgKeys")}</SectionTitle>
                          {canManage && b.status === "active" && <Button variant="outline" size="sm" onClick={() => setKeyDialog(true)}><PlusIcon data-icon="inline-start" />{t("sources.badges.newKey")}</Button>}
                        </div>
                        <p className="text-sm text-muted-foreground">{t("sources.badges.orgKeysHelp")}</p>
                        {keys.error ? <ErrorAlert error={keys.error} onRetry={keys.reload} />
                          : !keys.data ? <Skeleton className="h-10 w-full" />
                          : keys.data.length === 0 ? <p className="text-sm text-muted-foreground">{t("sources.badges.noKeys")}</p>
                          : (
                            <ul className="flex flex-col gap-2">
                              {keys.data.map((k) => (
                                <li key={k.public_id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                                  <KeyRoundIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                  <div className="flex min-w-0 flex-1 flex-col">
                                    <span className="truncate font-medium">{k.label ?? t("sources.badges.unnamedKey")}</span>
                                    <span className="text-xs text-muted-foreground">{k.revoked_at ? t("sources.badges.keyRevoked", { date: f.date(k.revoked_at) }) : t("sources.badges.keyCreated", { date: f.date(k.created_at) })}</span>
                                  </div>
                                  {k.revoked_at ? <Badge variant="outline">{t("sources.badges.keyRevokedBadge")}</Badge>
                                    : canManage && <Button variant="outline" size="sm" onClick={() => setRevokeKey(k)}>{t("sources.badges.revokeKey")}</Button>}
                                </li>
                              ))}
                            </ul>
                          )}
                      </section>
                    </>
                  )}

                  <Separator />
                  <section className="flex flex-col gap-3">
                    <SectionTitle>{t("sources.badges.history")}</SectionTitle>
                    {history.error ? <ErrorAlert error={history.error} onRetry={history.reload} />
                      : !history.data ? <Skeleton className="h-12 w-full" />
                      : history.data.length === 0 ? <p className="text-sm text-muted-foreground">{t("sources.badges.noHistory")}</p>
                      : (
                        <ol className="flex flex-col">
                          {history.data.map((h, i) => (
                            <li key={h.id ?? i} className="flex flex-col gap-1">
                              {i > 0 && <Separator className="my-3" />}
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                                <span className="font-medium">{optionLabel(t, locale, "badges.events", h.action)}</span>
                                <time className="text-muted-foreground" dateTime={h.created_at} title={f.dateTime(h.created_at)}>{f.relative(h.created_at)}</time>
                              </div>
                              {h.reason && <p className="text-sm">{h.reason}</p>}
                              <p className="text-xs text-muted-foreground">{[h.actor, h.source && optionLabel(t, locale, "badges.sources", h.source)].filter(Boolean).join(" ")}</p>
                            </li>
                          ))}
                        </ol>
                      )}
                  </section>
                </>
              )}
          </SheetBody>
          {canManage && b && (
            <SheetFooter className="border-t sm:flex-row sm:flex-wrap">
              {b.status !== "blocked" && <Button onClick={() => setEditing(true)}><PencilIcon data-icon="inline-start" />{b.status === "revoked" ? t("sources.badges.grantAgain") : t("common.edit")}</Button>}
              {b.status === "blocked" && <Button onClick={() => setAction("unblock")}><UndoIcon data-icon="inline-start" />{t("sources.badges.unblock")}</Button>}
              {b.status === "active" && <Button variant="outline" onClick={() => setAction("revoke")}><ShieldOffIcon data-icon="inline-start" />{t("sources.badges.revoke")}</Button>}
              {b.status !== "blocked" && <Button variant="outline" className="sm:ml-auto" onClick={() => setAction("block")}><BanIcon data-icon="inline-start" />{t("sources.badges.block")}</Button>}
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>

      {a && canManage && (
        <>
          <BadgeFormDialog open={editing} onOpenChange={setEditing} badge={b} onSaved={changed} />
          <ReasonDialog open={action === "revoke"} onOpenChange={(o) => !o && setAction(null)} destructive title={t("sources.badges.revokeTitle")} description={t("sources.badges.revokeDescription")}
            confirm={t("sources.badges.revoke")} onSubmit={async (reason) => { await call("POST", `${path(a)}/revoke`, { reason }); toast.success(t("sources.badges.toast.revoked")); changed() }} />
          <ReasonDialog open={action === "block"} onOpenChange={(o) => !o && setAction(null)} destructive title={t("sources.badges.blockTitle")} description={t("sources.badges.blockDescription")}
            confirm={t("sources.badges.block")} onSubmit={async (reason) => { await call("POST", `${path(a)}/block`, { reason }); toast.success(t("sources.badges.toast.blocked")); changed() }} />
          <UnblockDialog open={action === "unblock"} onOpenChange={(o) => !o && setAction(null)} onConfirm={async () => { await call("POST", `${path(a)}/unblock`); toast.success(t("sources.badges.toast.unblocked")); changed() }} />
          <NewKeyDialog open={keyDialog} onOpenChange={setKeyDialog} onCreate={async (label) => {
            const r = await call<{ token: string }>("POST", `${path(a)}/org-keys`, { label: orNull(label) })
            setToken(r.token); keys.reload()
          }} />
          <TokenDialog token={token} onClose={() => setToken(null)} />
          <AlertDialog open={!!revokeKey} onOpenChange={(o) => !o && setRevokeKey(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("sources.badges.revokeKeyTitle")}</AlertDialogTitle>
                <AlertDialogDescription>{t("sources.badges.revokeKeyDescription")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <Button variant="outline" onClick={() => setRevokeKey(null)}>{t("common.cancel")}</Button>
                <Button variant="destructive" onClick={async () => {
                  try { await call("POST", `/v1/badges/org-keys/${revokeKey!.public_id}/revoke`); toast.success(t("sources.badges.toast.keyRevoked")); keys.reload() } catch (err) { toast.error(text(err)) }
                  setRevokeKey(null)
                }}>{t("sources.badges.revokeKey")}</Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </>
  )
}

function UnblockDialog({ open, onOpenChange, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => Promise<void> }) {
  const { t } = useI18n()
  const text = useErrorText()
  const [busy, setBusy] = React.useState(false)
  return (
    <AlertDialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("sources.badges.unblockTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("sources.badges.unblockDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button disabled={busy} onClick={async () => {
            setBusy(true)
            try { await onConfirm(); onOpenChange(false) } catch (err) { toast.error(text(err)) } finally { setBusy(false) }
          }}>{busy && <Spinner data-icon="inline-start" />}{t("sources.badges.unblock")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function NewKeyDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (label: string) => Promise<void> }) {
  const { t } = useI18n()
  const text = useErrorText()
  const [label, setLabel] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const id = React.useId()
  React.useEffect(() => { if (open) { setLabel(""); setError(null) } }, [open])
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-md">
        <form className="contents" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(null); try { await onCreate(label); onOpenChange(false) } catch (err) { setError(text(err)) } finally { setBusy(false) } }}>
          <DialogHeader>
            <DialogTitle>{t("sources.badges.newKeyTitle")}</DialogTitle>
            <DialogDescription>{t("sources.badges.newKeyDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor={id}>{t("sources.badges.fields.keyLabel")}</FieldLabel>
              <Input id={id} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} autoComplete="off" aria-invalid={!!error || undefined} />
              <FieldDescription>{error ?? t("sources.badges.keyLabelHelp")}</FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("sources.badges.createKey")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* The key's token is returned once by Tower and never again: it stays here until the dialog is closed. */
function TokenDialog({ token, onClose }: { token: string | null; onClose: () => void }) {
  const { t } = useI18n()
  const [copied, setCopied] = React.useState(false)
  const last = React.useRef<string | null>(null)
  if (token) last.current = token
  React.useEffect(() => { if (token) setCopied(false) }, [token])
  return (
    <Dialog open={!!token} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("sources.badges.tokenTitle")}</DialogTitle>
          <DialogDescription>{t("sources.badges.tokenDescription")}</DialogDescription>
        </DialogHeader>
        <InputGroup>
          <InputGroupInput readOnly value={last.current ?? ""} aria-label={t("sources.badges.tokenTitle")} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          <InputGroupAddon align="inline-end">
            <InputGroupButton onClick={async () => { await navigator.clipboard?.writeText(last.current ?? ""); setCopied(true); toast.success(t("common.copied")) }}>
              {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}{copied ? t("common.copied") : t("common.copy")}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <DialogFooter><Button onClick={onClose}>{t("sources.badges.tokenDone")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
