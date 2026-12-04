/* /equipe/roles: ordered roles (highest first), permissions, daily limits (GET/POST/PATCH/DELETE /v1/roles, roles:manage). */
import * as React from "react"
import { ArrowDownIcon, ArrowUpIcon, EllipsisIcon, GripVerticalIcon, LockIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { useSecureSession } from "@/components/app/secure-session"
import { LoadError, PageGate, PageSkeleton, SecureNotice } from "@/components/admin/guard"
import { useHierarchy } from "@/components/admin/hierarchy"
import { groupCount, PermissionGroupPicker, PermissionMatrix } from "@/components/admin/permission-matrix"
import type { PermState, QuotaCatalogItem, Role } from "@/components/admin/types"
import { useAdminError, useLoad } from "@/components/admin/use-load"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PERMISSION_GROUPS } from "@/lib/permissions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { call } from "@/lib/tower-browser"

export function RolesPage(props: PageProps) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="roles" breadcrumb={[{ key: "nav.roles" }]}>
      <Roles />
    </AppShell>
  )
}

function Roles() {
  const { t } = useI18n()
  const { has } = useSession()
  return (
    <PageBody wide>
      <PageHeader title={t("admin.roles.title")} description={t("admin.roles.description")} />
      <SecureNotice permissions={["roles:manage", "quotas:manage"].filter(has)} />
      <PageGate permission="roles:manage"><RoleList /></PageGate>
    </PageBody>
  )
}

const toValue = (permissions: string[]): Record<string, PermState> => Object.fromEntries(permissions.map((p) => [p, "allow" as PermState]))
const fromValue = (v: Record<string, PermState>) => Object.entries(v).filter(([, s]) => s === "allow").map(([p]) => p)

function RoleList() {
  const { t } = useI18n()
  const message = useAdminError()
  const { ensureSecure } = useSecureSession()
  const h = useHierarchy()
  const roles = useLoad(() => call<{ items: Role[] }>("GET", "/v1/roles"), [])
  const [editing, setEditing] = React.useState<string | null>(null)
  const [creating, setCreating] = React.useState(false)
  const [drag, setDrag] = React.useState<{ id: string; over: string | null } | null>(null)
  const [busy, setBusy] = React.useState(false)

  if (roles.error) return <LoadError error={roles.error} onRetry={roles.reload} />
  if (!roles.data) return <PageSkeleton />
  const all = roles.data.items
  const custom = all.filter((r) => r.kind === "custom").sort((a, b) => b.position - a.position)
  const special = all.filter((r) => r.kind !== "custom")
  const editingRole = all.find((r) => r.id === editing) ?? null

  async function move(role: Role, position: number) {
    if (position === role.position || busy) return
    if (!(await ensureSecure())) return
    setBusy(true)
    try { await call("PATCH", `/v1/roles/${role.id}`, { position }); roles.reload(); toast.success(t("admin.roles.moved", { role: role.name })) }
    catch (e) { toast.error(message(e)) } finally { setBusy(false) }
  }
  const moveReason = (r: Role, target: Role | undefined) =>
    h.roleBlocked(r.position) ? t("admin.account.roleAbove") : !target ? null : h.roleBlocked(target.position) ? t("admin.roles.moveAbove") : null

  const row = (r: Role, i: number) => {
    const isCustom = r.kind === "custom"
    const above = custom[i - 1], below = custom[i + 1]
    const upReason = moveReason(r, above), downReason = moveReason(r, below)
    return (
      <TableRow key={r.id} className={drag?.over === r.id && drag.id !== r.id ? "bg-muted" : undefined}
        draggable={isCustom && !h.roleBlocked(r.position)}
        onDragStart={() => setDrag({ id: r.id, over: null })}
        onDragOver={(e) => { if (drag && isCustom) { e.preventDefault(); if (drag.over !== r.id) setDrag({ ...drag, over: r.id }) } }}
        onDrop={() => { const from = custom.find((x) => x.id === drag?.id); setDrag(null); if (from && isCustom) { if (h.roleBlocked(r.position)) toast.error(t("admin.roles.moveAbove")); else void move(from, r.position) } }}
        onDragEnd={() => setDrag(null)}>
        <TableCell className="w-32 sm:w-24">
          {isCustom ? (
            <div className="flex items-center gap-0.5">
              <GripVerticalIcon className="size-4 cursor-grab text-muted-foreground" aria-hidden />
              <MoveButton label={t("admin.roles.moveUp", { role: r.name })} reason={upReason} disabled={!above || !!upReason || busy} onClick={() => move(r, above!.position)}><ArrowUpIcon /></MoveButton>
              <MoveButton label={t("admin.roles.moveDown", { role: r.name })} reason={downReason} disabled={!below || !!downReason || busy} onClick={() => move(r, below!.position)}><ArrowDownIcon /></MoveButton>
            </div>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild><span tabIndex={0} className="inline-flex px-1"><LockIcon className="size-4 text-muted-foreground" aria-label={t("admin.roles.fixed")} /></span></TooltipTrigger>
              <TooltipContent className="max-w-64 text-pretty">{t(`admin.roles.fixedHint.${r.kind}`)}</TooltipContent>
            </Tooltip>
          )}
        </TableCell>
        <TableCell>
          <button type="button" className="flex flex-wrap items-center gap-2 text-left font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={() => setEditing(r.id)}>
            {r.name}
            {r.kind !== "custom" && <Badge variant="outline">{t(`admin.roles.kind.${r.kind}`)}</Badge>}
            {r.public && <Badge variant="secondary">{t("admin.roles.public")}</Badge>}
          </button>
        </TableCell>
        <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">{r.kind === "visitors" ? t("common.none") : r.kind === "base" ? t("admin.roles.everyone") : t("admin.roles.members", { count: r.members })}</TableCell>
        <TableCell className="hidden text-muted-foreground tabular-nums md:table-cell">{t("admin.roles.permissionCount", { count: r.permissions.length })}</TableCell>
        <TableCell className="w-12 text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="size-11 sm:size-8" aria-label={t("admin.roles.actionsFor", { role: r.name })}><EllipsisIcon /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem onSelect={() => setEditing(r.id)}><PencilIcon />{t("common.edit")}</DropdownMenuItem>
                {isCustom && <><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" disabled={h.roleBlocked(r.position)} onSelect={() => setEditing(r.id)}><Trash2Icon />{t("admin.roles.delete")}</DropdownMenuItem></>}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </TableRow>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground tabular-nums">{t("admin.roles.count", { count: all.length })}</p>
        <Button onClick={async () => { if (await ensureSecure()) setCreating(true) }}><PlusIcon data-icon="inline-start" />{t("admin.roles.create")}</Button>
      </div>
      <div className="rounded-2xl border">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-24"><span className="sr-only">{t("admin.roles.columns.order")}</span></TableHead>
              <TableHead>{t("admin.roles.columns.role")}</TableHead>
              <TableHead className="hidden sm:table-cell">{t("admin.roles.columns.members")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("admin.roles.columns.permissions")}</TableHead>
              <TableHead className="w-12"><span className="sr-only">{t("admin.roles.columns.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{custom.map(row)}{special.map((r) => row(r, -1))}</TableBody>
        </Table>
      </div>
      <p className="max-w-prose text-sm text-muted-foreground text-pretty">{t("admin.roles.orderHint")}</p>
      <RoleSheet role={editingRole} onClose={() => setEditing(null)} onChanged={roles.reload} />
      <CreateRoleDialog open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); roles.reload() }} />
    </div>
  )
}

function MoveButton({ label, reason, disabled, onClick, children }: { label: string; reason: string | null; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  const button = <Button variant="ghost" size="icon-xs" className="size-11 sm:size-6" aria-label={label} disabled={disabled} onClick={onClick}>{children}</Button>
  if (!reason) return button
  return (
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0} className="inline-flex">{button}</span></TooltipTrigger>
      <TooltipContent className="max-w-64 text-pretty">{reason}</TooltipContent>
    </Tooltip>
  )
}

/* ---------- Shared form: name, public, permissions ---------- */

function useRolePermissionRules(role: Role | null) {
  const { t } = useI18n()
  const h = useHierarchy()
  const blocked = role ? h.roleBlocked(role.position) : false
  return {
    blocked,
    reason: (p: string) => blocked ? t("admin.account.roleAbove") : !h.holds(p) ? t("admin.matrix.escalation") : null,
  }
}

function CreateRoleDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useI18n()
  const message = useAdminError()
  const { ensureSecure } = useSecureSession()
  const rules = useRolePermissionRules(null)
  const [name, setName] = React.useState("")
  const [isPublic, setPublic] = React.useState(false)
  const [perms, setPerms] = React.useState<Record<string, PermState>>({})
  const [group, setGroup] = React.useState(PERMISSION_GROUPS[0]!.key)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => { if (open) { setName(""); setPublic(false); setPerms({}); setError(null) } }, [open])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError(t("admin.roles.nameRequired")); return }
    if (!(await ensureSecure())) return
    setBusy(true); setError(null)
    try {
      await call("POST", "/v1/roles", { name: name.trim(), public: isPublic, permissions: fromValue(perms) })
      toast.success(t("admin.roles.created", { role: name.trim() }))
      onCreated()
    } catch (err) { setError(message(err)) } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-2xl">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("admin.roles.createTitle")}</DialogTitle>
            <DialogDescription>{t("admin.roles.createDescription")}</DialogDescription>
          </DialogHeader>
          <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
            <FieldGroup>
              <RoleFields name={name} onName={setName} isPublic={isPublic} onPublic={setPublic} error={error} idPrefix="create" />
              <FieldSet>
                <FieldLegend variant="label">{t("admin.roles.permissions")}</FieldLegend>
                <PermissionGroupPicker value={group} onChange={setGroup} counts={groupCount(perms, (s) => s === "allow")} />
                <PermissionMatrix mode="binary" value={perms} groups={[group]} disabledReason={rules.reason} onChange={(p, next) => setPerms((v) => ({ ...v, [p]: next }))} />
              </FieldSet>
            </FieldGroup>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("admin.roles.createAction")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RoleFields({ name, onName, isPublic, onPublic, error, idPrefix, locked = false, nameLocked = false }: {
  name: string; onName: (v: string) => void; isPublic: boolean; onPublic: (v: boolean) => void; error: string | null; idPrefix: string; locked?: boolean; nameLocked?: boolean
}) {
  const { t } = useI18n()
  return (
    <>
      <Field data-invalid={!!error || undefined} data-disabled={nameLocked || locked || undefined}>
        <FieldLabel htmlFor={`${idPrefix}-name`}>{t("admin.roles.name")}</FieldLabel>
        <Input id={`${idPrefix}-name`} value={name} maxLength={100} disabled={nameLocked || locked} onChange={(e) => onName(e.target.value)} aria-invalid={!!error || undefined} />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      {!nameLocked && (
        <Field orientation="horizontal" data-disabled={locked || undefined}>
          <FieldContent>
            <FieldLabel htmlFor={`${idPrefix}-public`}>{t("admin.roles.publicLabel")}</FieldLabel>
            <FieldDescription>{t("admin.roles.publicHint")}</FieldDescription>
          </FieldContent>
          <Switch id={`${idPrefix}-public`} checked={isPublic} disabled={locked} onCheckedChange={onPublic} />
        </Field>
      )}
    </>
  )
}

/* ---------- Edit sheet ---------- */

function RoleSheet({ role, onClose, onChanged }: { role: Role | null; onClose: () => void; onChanged: () => void }) {
  const { t } = useI18n()
  const message = useAdminError()
  const { has } = useSession()
  const { ensureSecure } = useSecureSession()
  const rules = useRolePermissionRules(role)
  const last = React.useRef<Role | null>(null)
  if (role) last.current = role
  const r = last.current
  const [name, setName] = React.useState("")
  const [isPublic, setPublic] = React.useState(false)
  const [perms, setPerms] = React.useState<Record<string, PermState>>({})
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [tab, setTab] = React.useState("general")
  const [group, setGroup] = React.useState(PERMISSION_GROUPS[0]!.key)
  React.useEffect(() => { setTab("general") }, [role?.id])
  React.useEffect(() => { if (role) { setName(role.name); setPublic(role.public); setPerms(toValue(role.permissions)); setError(null) } }, [role?.id, role?.name, role?.public, role?.permissions.join()])

  if (!r) return null
  const custom = r.kind === "custom"
  const dirty = (custom && (name.trim() !== r.name || isPublic !== r.public)) || fromValue(perms).sort().join() !== [...r.permissions].sort().join()

  async function save() {
    if (!r || !name.trim()) { setError(t("admin.roles.nameRequired")); return }
    if (!(await ensureSecure())) return
    setBusy(true); setError(null)
    try {
      await call("PATCH", `/v1/roles/${r.id}`, { ...(custom ? { name: name.trim(), public: isPublic } : {}), permissions: fromValue(perms) })
      toast.success(t("admin.roles.saved", { role: name.trim() }))
      onChanged(); onClose()
    } catch (e) { setError(message(e)) } finally { setBusy(false) }
  }
  async function remove() {
    if (!r) return
    if (!(await ensureSecure())) return
    setBusy(true)
    try { await call("DELETE", `/v1/roles/${r.id}`); toast.success(t("admin.roles.deleted", { role: r.name })); setConfirmDelete(false); onChanged(); onClose() }
    catch (e) { toast.error(message(e)); setConfirmDelete(false) } finally { setBusy(false) }
  }

  return (
    <Sheet open={!!role} onOpenChange={(o) => !o && !busy && onClose()}>
      <SheetContent className="data-[side=right]:sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{r.name}</SheetTitle>
          <SheetDescription>{custom ? t("admin.roles.sheetDescription", { count: r.members }) : t(`admin.roles.fixedHint.${r.kind}`)}</SheetDescription>
        </SheetHeader>
        <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-0">
          <div className="overflow-x-auto px-4 pb-3">
            <TabsList>
              <TabsTrigger value="general">{t("admin.roles.tabs.general")}</TabsTrigger>
              <TabsTrigger value="permissions">{t("admin.roles.tabs.permissions")}<span className="text-xs text-muted-foreground tabular-nums">{fromValue(perms).length}</span></TabsTrigger>
              {has("quotas:manage") && <TabsTrigger value="quotas">{t("admin.roles.tabs.quotas")}</TabsTrigger>}
            </TabsList>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="px-4 pb-6">
              <TabsContent value="general">
                <FieldGroup className="gap-6">
                  {!custom && <Alert><LockIcon /><AlertDescription>{t(`admin.roles.explain.${r.kind}`)}</AlertDescription></Alert>}
                  {rules.blocked && <Alert><LockIcon /><AlertDescription>{t("admin.roles.rankLocked")}</AlertDescription></Alert>}
                  <FieldGroup>
                    <RoleFields name={name} onName={setName} isPublic={isPublic} onPublic={setPublic} error={error} idPrefix="edit" locked={rules.blocked} nameLocked={!custom} />
                  </FieldGroup>
                  {custom && !rules.blocked && (
                    <>
                      <Separator />
                      <div className="flex flex-col items-start gap-2">
                        <h3 className="text-sm font-semibold">{t("admin.roles.dangerTitle")}</h3>
                        <p className="max-w-prose text-sm text-muted-foreground text-pretty">{t("admin.roles.dangerDescription")}</p>
                        <Button variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2Icon data-icon="inline-start" />{t("admin.roles.delete")}</Button>
                      </div>
                    </>
                  )}
                </FieldGroup>
              </TabsContent>
              <TabsContent value="permissions" className="flex flex-col gap-4">
                <PermissionGroupPicker value={group} onChange={setGroup} counts={groupCount(perms, (s) => s === "allow")} />
                <PermissionMatrix mode="binary" value={perms} groups={[group]} disabledReason={rules.reason} onChange={(p, next) => setPerms((v) => ({ ...v, [p]: next }))} />
              </TabsContent>
              {has("quotas:manage") && <TabsContent value="quotas"><RoleQuotas role={r} locked={rules.blocked} /></TabsContent>}
            </div>
          </ScrollArea>
        </Tabs>
        <SheetFooter className="flex-row justify-end border-t">
          <Button variant="outline" onClick={onClose} disabled={busy}>{t("common.close")}</Button>
          <Button onClick={save} disabled={busy || !dirty || rules.blocked}>{busy && <Spinner data-icon="inline-start" />}{t("common.save")}</Button>
        </SheetFooter>
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("admin.roles.deleteTitle", { role: r.name })}</AlertDialogTitle>
              <AlertDialogDescription>{t("admin.roles.deleteDescription", { count: r.members })}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" disabled={busy} onClick={(e) => { e.preventDefault(); void remove() }}>{busy && <Spinner data-icon="inline-start" />}{t("admin.roles.delete")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}

/* ---------- Daily limits (PUT /v1/roles/{id}/quotas) ---------- */

/* Tower's RoleOut does not carry the limits (docs/tower/api-reference.md), so what was saved here is remembered per page. */
const savedLimits = new Map<string, Record<string, number>>()

function RoleQuotas({ role, locked }: { role: Role; locked: boolean }) {
  const { t, locale } = useI18n()
  const message = useAdminError()
  const { ensureSecure } = useSecureSession()
  const catalog = useLoad(() => call<{ items: QuotaCatalogItem[] }>("GET", "/v1/quotas"), [])
  const initial = savedLimits.get(role.id) ?? (role as Role & { quotas?: Record<string, number> }).quotas ?? {}
  const [values, setValues] = React.useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, String(v)])))
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function save() {
    const limits: Record<string, number> = {}
    for (const [k, v] of Object.entries(values)) if (v.trim() !== "") {
      const n = Number(v)
      if (!Number.isInteger(n) || n < 0 || n > 1_000_000) { setError(t("admin.quotas.invalid")); return }
      limits[k] = n
    }
    if (!(await ensureSecure())) return
    setBusy(true); setError(null)
    try {
      const out = await call<{ limits: Record<string, number> }>("PUT", `/v1/roles/${role.id}/quotas`, { limits })
      savedLimits.set(role.id, out.limits)
      toast.success(t("admin.quotas.saved", { role: role.name }))
    } catch (e) { setError(message(e)) } finally { setBusy(false) }
  }

  return (
    <FieldSet>
      <FieldLegend variant="label">{t("admin.quotas.title")}</FieldLegend>
      <FieldDescription>{t("admin.quotas.description")}</FieldDescription>
      {catalog.error ? <LoadError error={catalog.error} onRetry={catalog.reload} />
        : !catalog.data ? <PageSkeleton /> : (
          <FieldGroup className="gap-4">
            {catalog.data.items.map((q) => (
              <Field key={q.quota} orientation="horizontal" data-disabled={locked || undefined} className="items-center">
                <FieldContent>
                  <FieldLabel htmlFor={`quota-${q.quota}`}>{hasKey(locale, `admin.quotaNames.${q.quota.replace(".", "_")}`) ? t(`admin.quotaNames.${q.quota.replace(".", "_")}`) : q.quota}</FieldLabel>
                  <FieldDescription>{t("admin.quotas.default", { count: q.default_limit })}</FieldDescription>
                </FieldContent>
                <Input id={`quota-${q.quota}`} type="number" inputMode="numeric" min={0} max={1_000_000} className="w-28 tabular-nums" disabled={locked}
                  value={values[q.quota] ?? ""} placeholder={String(q.default_limit)} onChange={(e) => setValues((v) => ({ ...v, [q.quota]: e.target.value }))} />
              </Field>
            ))}
            {error && <FieldError>{error}</FieldError>}
            <Button variant="outline" className="w-fit" onClick={save} disabled={busy || locked}>{busy && <Spinner data-icon="inline-start" />}{t("admin.quotas.save")}</Button>
          </FieldGroup>
        )}
    </FieldSet>
  )
}
