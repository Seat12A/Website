/* /equipe/comptes/<id>: roles, personal permissions (three states), status and activity of one account. */
import * as React from "react"
import { BanIcon, CirclePlusIcon, EllipsisIcon, LockIcon, ShieldAlertIcon, UndoIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { useSecureSession } from "@/components/app/secure-session"
import { AuditSheet, AuditTable } from "@/components/admin/audit"
import { AccountAvatar, accountName, highestRole, RoleBadge, StatusBadge } from "@/components/admin/bits"
import { LoadError, PageGate, PageSkeleton, SecureNotice } from "@/components/admin/guard"
import { useHierarchy } from "@/components/admin/hierarchy"
import { groupCount, PermissionGroupPicker, PermissionMatrix } from "@/components/admin/permission-matrix"
import type { AccountOut, AuditEntry, AuditPage, PermState, Role } from "@/components/admin/types"
import { useAdminError, useLoad } from "@/components/admin/use-load"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/react"
import { PERMISSION_GROUPS } from "@/lib/permissions"
import { call, cancelled, qs, signChallenge, TowerError } from "@/lib/tower-browser"

export function AccountPage(props: PageProps & { id: string | null }) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="accounts"
      breadcrumb={[{ key: "nav.accounts", href: "/equipe/comptes" }, { key: "admin.account.crumb" }]}>
      <AccountScreen id={props.id} />
    </AppShell>
  )
}

function AccountScreen({ id }: { id: string | null }) {
  return <PageBody wide>{id ? <PageGate permission="users:read"><AccountLoader id={id} /></PageGate> : <NotFound />}</PageBody>
}

function NotFound() {
  const { t } = useI18n()
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyTitle>{t("admin.account.notFoundTitle")}</EmptyTitle>
        <EmptyDescription>{t("admin.account.notFoundDescription")}</EmptyDescription>
      </EmptyHeader>
      <Button variant="outline" asChild><a href="/equipe/comptes">{t("admin.account.backToList")}</a></Button>
    </Empty>
  )
}

function AccountLoader({ id }: { id: string }) {
  const account = useLoad(() => call<AccountOut>("GET", `/v1/accounts/${encodeURIComponent(id)}`), [id])
  const roles = useLoad(() => call<{ items: Role[] }>("GET", "/v1/roles"), [])
  if (account.error instanceof TowerError && account.error.status === 404) return <NotFound />
  if (account.error) return <LoadError error={account.error} onRetry={account.reload} />
  if (roles.error) return <LoadError error={roles.error} onRetry={roles.reload} />
  if (!account.data || !roles.data) return <PageSkeleton />
  return <AccountView account={account.data} roles={roles.data.items} onChange={account.setData} />
}

const TABS = ["overview", "roles", "permissions", "status", "activity"] as const
type TabKey = (typeof TABS)[number]

/* The open tab lives in the address (#roles), so a shared link opens the same tab. */
function useHashTab(): [TabKey, (t: TabKey) => void] {
  const [tab, setTab] = React.useState<TabKey>("overview")
  React.useEffect(() => {
    const read = () => { const h = location.hash.slice(1) as TabKey; if (TABS.includes(h)) setTab(h) }
    read()
    window.addEventListener("hashchange", read)
    return () => window.removeEventListener("hashchange", read)
  }, [])
  return [tab, (next) => { setTab(next); history.replaceState(null, "", `#${next}`) }]
}

const STATUS_ACTIONS: { kind: StatusKind; permission: string; show: (a: AccountOut) => boolean; destructive?: boolean }[] = [
  { kind: "restrict", permission: "users:restrict", show: (a) => a.status !== "banned" },
  { kind: "lift", permission: "users:restrict", show: (a) => a.status === "restricted" },
  { kind: "ban", permission: "users:ban", show: (a) => a.status !== "banned", destructive: true },
  { kind: "unban", permission: "users:ban", show: (a) => a.status === "banned" },
]

function AccountView({ account, roles, onChange }: { account: AccountOut; roles: Role[]; onChange: (a: AccountOut) => void }) {
  const { t, f } = useI18n()
  const { me, has } = useSession()
  const { ensureSecure } = useSecureSession()
  const h = useHierarchy()
  const [tab, setTab] = useHashTab()
  const [dialog, setDialog] = React.useState<StatusKind | null>(null)
  const self = me?.id === account.id
  const name = accountName(account, t("admin.accounts.unnamed"))
  const top = highestRole(account)
  const personal = account.allowed.length + account.denied.length
  const statusLock = self ? t("admin.status.self") : account.is_owner ? t("admin.account.ownerLocked") : h.accountBlock(account) === "rank" ? t("admin.account.rankLocked") : null
  const actions = STATUS_ACTIONS.filter((a) => a.show(account) && has(a.permission))

  async function openStatus(kind: StatusKind) {
    if ((kind === "ban" || kind === "unban") && !(await ensureSecure())) return
    setDialog(kind)
  }
  const status = { lock: statusLock, actions, open: openStatus }

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-4">
          <AccountAvatar name={account.display_name} size="lg" />
          <div className="min-w-0 flex-1">
            <PageHeader title={name} description={t("admin.account.description")} actions={actions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline"><EllipsisIcon data-icon="inline-start" />{t("admin.account.actions")}</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    {actions.map((a) => (
                      <DropdownMenuItem key={a.kind} variant={a.destructive ? "destructive" : "default"} disabled={!!statusLock} onSelect={() => openStatus(a.kind)}>
                        {t(`admin.status.actions.${a.kind}`)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={() => setTab("roles")}>{t("admin.account.tabs.roles")}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setTab("permissions")}>{t("admin.account.tabs.permissions")}</DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <StatusBadge status={account.status} />
          {account.is_owner && <Badge>{t("nav.owner")}</Badge>}
          {top && <RoleBadge role={top} />}
          {self && <Badge variant="outline">{t("admin.account.you")}</Badge>}
          <Separator orientation="vertical" className="hidden h-4 sm:block" />
          <span>{t("admin.account.id")} <span className="font-mono text-foreground">{account.id}</span></span>
          <span>{t("admin.accounts.columns.discord")} <span className="font-mono text-foreground">{account.discord_id ?? t("common.none")}</span></span>
          <span>{t("admin.accounts.columns.created")} <span className="text-foreground">{f.date(account.created_at)}</span></span>
        </div>
      </div>
      <SecureNotice permissions={["roles:manage", "permissions:manage_others", "permissions:manage_self", "users:ban"].filter(has)} />
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)} className="gap-6">
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList>
            <TabsTrigger value="overview">{t("admin.account.tabs.overview")}</TabsTrigger>
            <TabsTrigger value="roles">{t("admin.account.tabs.roles")}<span className="text-xs text-muted-foreground tabular-nums">{account.roles.length}</span></TabsTrigger>
            <TabsTrigger value="permissions">{t("admin.account.tabs.permissions")}<span className="text-xs text-muted-foreground tabular-nums">{personal}</span></TabsTrigger>
            <TabsTrigger value="status">{t("admin.account.tabs.status")}</TabsTrigger>
            <TabsTrigger value="activity">{t("admin.account.tabs.activity")}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="overview"><Overview account={account} go={setTab} /></TabsContent>
        <TabsContent value="roles"><RolesCard account={account} roles={roles} onChange={onChange} /></TabsContent>
        <TabsContent value="permissions"><PermissionsCard account={account} roles={roles} onChange={onChange} /></TabsContent>
        <TabsContent value="status"><StatusCard account={account} status={status} /></TabsContent>
        <TabsContent value="activity"><ActivityCard account={account} /></TabsContent>
      </Tabs>
      <StatusDialog kind={dialog} account={account} onClose={() => setDialog(null)} onDone={(a) => { onChange(a); setDialog(null) }} />
    </>
  )
}

/* ---------- Overview: one screen, with counters and links to the other tabs ---------- */

function Overview({ account, go }: { account: AccountOut; go: (t: TabKey) => void }) {
  const { t, f } = useI18n()
  const { me, has, can } = useSession()
  const self = me?.id === account.id
  const ready = can("audit:read") || self
  const log = useLoad(() => call<AuditPage>("GET", `/v1/audit${qs({ account_id: account.id, limit: 3 })}`), [account.id, ready], (has("audit:read") || self) && ready)
  const link = (tab: TabKey, label: string) => <Button variant="link" size="sm" className="h-auto w-fit px-0" onClick={() => go(tab)}>{label}</Button>
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card size="sm">
        <CardHeader><CardTitle>{t("admin.account.roles.title")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {account.roles.length ? account.roles.map((r) => <RoleBadge key={r.id} role={r} />) : <span className="text-sm text-muted-foreground">{t("admin.account.roles.none")}</span>}
          </div>
          {link("roles", t("admin.account.overview.manageRoles"))}
        </CardContent>
      </Card>
      <Card size="sm">
        <CardHeader><CardTitle>{t("admin.account.permissions.title")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm tabular-nums">{t("admin.account.overview.personal", { count: account.allowed.length + account.denied.length, allowed: account.allowed.length, denied: account.denied.length })}</p>
          {link("permissions", t("admin.account.overview.seePermissions"))}
        </CardContent>
      </Card>
      <Card size="sm">
        <CardHeader><CardTitle>{t("admin.status.title")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StatusBadge status={account.status} />
            <span className="text-muted-foreground">
              {account.status === "restricted" ? (account.restricted_until ? t("admin.status.restrictedUntil", { date: f.date(account.restricted_until) }) : t("admin.status.restrictedOpen"))
                : account.status === "banned" ? t("admin.status.bannedHint") : t("admin.status.activeHint")}
            </span>
          </div>
          {link("status", t("admin.account.overview.seeStatus"))}
        </CardContent>
      </Card>
      <Card size="sm">
        <CardHeader><CardTitle>{t("admin.account.activity.title")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          {!(has("audit:read") || self) ? <p className="text-sm text-muted-foreground">{t("admin.account.activity.noAccess")}</p>
            : !ready ? <p className="text-sm text-muted-foreground">{t("admin.secure.title")}</p>
            : !log.data ? <Skeleton className="h-16 w-full" />
            : log.data.items.length === 0 ? <p className="text-sm text-muted-foreground">{t("admin.account.activity.empty")}</p>
            : (
              <ul className="flex flex-col gap-2">
                {log.data.items.map((e) => (
                  <li key={e.id} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-mono text-xs">{e.action}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums" title={f.dateTime(e.created_at)}>{f.relative(e.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          {link("activity", t("admin.account.overview.seeActivity"))}
        </CardContent>
      </Card>
    </div>
  )
}

/* ---------- Roles ---------- */

function RolesCard({ account, roles, onChange }: { account: AccountOut; roles: Role[]; onChange: (a: AccountOut) => void }) {
  const { t } = useI18n()
  const message = useAdminError()
  const { me, has } = useSession()
  const { ensureSecure } = useSecureSession()
  const h = useHierarchy()
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState<string | null>(null)
  const self = me?.id === account.id
  const base = roles.find((r) => r.kind === "base")
  const held = new Set(account.roles.map((r) => r.id))
  const assignable = roles.filter((r) => r.kind === "custom" && !held.has(r.id)).sort((a, b) => b.position - a.position)

  const accountReason = account.is_owner ? t("admin.account.ownerLocked")
    : self && !h.holds("permissions:manage_self") ? t("admin.account.needSelf")
    : h.accountBlock(account) === "rank" ? t("admin.account.rankLocked") : null
  const roleReason = (r: Role) => accountReason ?? (h.roleBlocked(r.position) ? t("admin.account.roleAbove") : !h.holds("roles:manage") ? t("admin.account.needRoles") : null)

  async function change(body: { add?: string[]; remove?: string[] }, role: Role, added: boolean) {
    if (!(await ensureSecure())) return
    setBusy(role.id)
    try {
      onChange(await call<AccountOut>("PATCH", `/v1/accounts/${account.id}/roles`, body))
      toast.success(t(added ? "admin.account.roleAdded" : "admin.account.roleRemoved", { role: role.name }))
      setOpen(false)
    } catch (e) { toast.error(message(e)) } finally { setBusy(null) }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin.account.roles.title")}</CardTitle>
        <CardDescription>{t("admin.account.roles.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2">
        {base && <Tooltip><TooltipTrigger asChild><span tabIndex={0}><Badge variant="outline"><LockIcon data-icon="inline-start" />{base.name}</Badge></span></TooltipTrigger><TooltipContent className="max-w-64 text-pretty">{t("admin.account.roles.baseHint")}</TooltipContent></Tooltip>}
        {[...account.roles].sort((a, b) => b.position - a.position).map((r) => {
          const reason = has("roles:manage") ? roleReason(r) : t("admin.account.needRoles")
          return (
            <Badge key={r.id} variant="secondary" className="h-7 gap-1 pr-1 pl-3 text-sm">
              {r.name}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={reason ? 0 : -1} className="inline-flex">
                    <Button type="button" variant="ghost" size="icon-xs" className="rounded-full" disabled={!!reason || busy === r.id}
                      aria-label={t("admin.account.roles.remove", { role: r.name })} onClick={() => change({ remove: [r.id] }, r, false)}>
                      {busy === r.id ? <Spinner /> : <XIcon />}
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-64 text-pretty">{reason ?? t("admin.account.roles.remove", { role: r.name })}</TooltipContent>
              </Tooltip>
            </Badge>
          )
        })}
        {account.roles.length === 0 && <span className="text-sm text-muted-foreground">{t("admin.account.roles.none")}</span>}
        {has("roles:manage") && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" disabled={!!accountReason}><CirclePlusIcon data-icon="inline-start" />{t("admin.account.roles.add")}</Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-0">
              <Command>
                <CommandInput placeholder={t("admin.account.roles.search")} />
                <CommandList>
                  <CommandEmpty>{t("admin.account.roles.noMatch")}</CommandEmpty>
                  <CommandGroup>
                    {assignable.map((r) => {
                      const reason = roleReason(r)
                      return (
                        <CommandItem key={r.id} value={r.name} disabled={!!reason || !!busy} onSelect={() => change({ add: [r.id] }, r, true)}>
                          <Tooltip>
                            <TooltipTrigger asChild><span className="pointer-events-auto flex min-w-0 flex-1 items-center justify-between gap-2"><span className="truncate">{r.name}</span>{reason && <LockIcon className="text-muted-foreground" />}</span></TooltipTrigger>
                            {reason && <TooltipContent className="max-w-64 text-pretty">{reason}</TooltipContent>}
                          </Tooltip>
                        </CommandItem>
                      )
                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        )}
      </CardContent>
    </Card>
  )
}

/* ---------- Personal permissions ---------- */

const stateOf = (a: AccountOut): Record<string, PermState> => {
  const v: Record<string, PermState> = {}
  for (const p of a.allowed) v[p] = "allow"
  for (const p of a.denied) v[p] = "deny"
  return v
}

function PermissionsCard({ account, roles, onChange }: { account: AccountOut; roles: Role[]; onChange: (a: AccountOut) => void }) {
  const { t } = useI18n()
  const message = useAdminError()
  const { me } = useSession()
  const { ensureSecure } = useSecureSession()
  const h = useHierarchy()
  const original = React.useMemo(() => stateOf(account), [account])
  const [draft, setDraft] = React.useState(original)
  const [busy, setBusy] = React.useState(false)
  const [group, setGroup] = React.useState(PERMISSION_GROUPS[0]!.key)
  const [onlyChanged, setOnlyChanged] = React.useState(false)
  React.useEffect(() => setDraft(original), [original])
  const self = me?.id === account.id

  const base = roles.find((r) => r.kind === "base")
  const inherited = React.useMemo(() => {
    const out: Record<string, string[]> = {}
    for (const r of [...(base ? [base] : []), ...account.roles.map((x) => roles.find((y) => y.id === x.id) ?? x)])
      for (const p of r.permissions) (out[p] ??= []).push(r.name)
    return out
  }, [account.roles, roles, base])

  const changes: Record<string, PermState> = {}
  for (const p of new Set([...Object.keys(original), ...Object.keys(draft)])) if ((original[p] ?? null) !== (draft[p] ?? null)) changes[p] = draft[p] ?? null
  const dirty = Object.keys(changes).length

  const needed = self ? "permissions:manage_self" : "permissions:manage_others"
  const accountReason = account.is_owner ? t("admin.account.ownerLocked")
    : !h.holds(needed) ? t(self ? "admin.account.needSelf" : "admin.account.needOthers")
    : h.accountBlock(account) === "rank" ? t("admin.account.rankLocked") : null
  const disabledReason = (p: string) => accountReason ?? (!h.holds(p) ? t("admin.matrix.escalation") : null)

  async function save() {
    if (!(await ensureSecure())) return
    setBusy(true)
    try {
      onChange(await call<AccountOut>("PATCH", `/v1/accounts/${account.id}/permissions`, { changes }))
      toast.success(t("admin.account.permissions.saved"))
    } catch (e) { toast.error(message(e)) } finally { setBusy(false) }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin.account.permissions.title")}</CardTitle>
        <CardDescription>{t("admin.account.permissions.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {account.is_owner && (
          <Alert><ShieldAlertIcon /><AlertTitle>{t("admin.account.owner.title")}</AlertTitle><AlertDescription>{t("admin.account.owner.description")}</AlertDescription></Alert>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <PermissionGroupPicker value={group} onChange={setGroup} counts={groupCount(draft, (s) => s !== null)} />
          <Field orientation="horizontal" className="w-fit items-center">
            <Switch id="only-changed" checked={onlyChanged} onCheckedChange={setOnlyChanged} />
            <FieldLabel htmlFor="only-changed">{t("admin.account.permissions.onlyChanged")}</FieldLabel>
          </Field>
        </div>
        {onlyChanged && !PERMISSION_GROUPS.find((g) => g.key === group)!.permissions.some((p) => draft[p]) && (
          <p className="text-sm text-muted-foreground">{t("admin.account.permissions.noneChanged")}</p>
        )}
        <PermissionMatrix mode="tri" value={draft} inherited={inherited} ownerAll={account.is_owner} readOnly={account.is_owner}
          groups={[group]} filter={onlyChanged ? (p) => !!draft[p] : undefined}
          disabledReason={disabledReason} onChange={(p, next) => setDraft((d) => ({ ...d, [p]: next }))} />
      </CardContent>
      {dirty > 0 && (
        <CardFooter className="sticky bottom-0 flex-wrap justify-between gap-3 border-t bg-card">
          <p className="text-sm text-muted-foreground tabular-nums">{t("admin.account.permissions.pending", { count: dirty })}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setDraft(original)} disabled={busy}>{t("admin.account.permissions.discard")}</Button>
            <Button onClick={save} disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("admin.account.permissions.save")}</Button>
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

/* ---------- Status ---------- */

type StatusKind = "restrict" | "lift" | "ban" | "unban"

interface StatusControls { lock: string | null; actions: typeof STATUS_ACTIONS; open: (k: StatusKind) => void }

function StatusCard({ account, status }: { account: AccountOut; status: StatusControls }) {
  const { t, f } = useI18n()
  const icons = { restrict: ShieldAlertIcon, lift: UndoIcon, ban: BanIcon, unban: UndoIcon }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin.status.title")}</CardTitle>
        <CardDescription>{t("admin.status.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={account.status} />
          <span className="text-sm text-muted-foreground">
            {account.status === "restricted" ? (account.restricted_until ? t("admin.status.restrictedUntil", { date: f.date(account.restricted_until) }) : t("admin.status.restrictedOpen"))
              : account.status === "banned" ? t("admin.status.bannedHint") : t("admin.status.activeHint")}
          </span>
        </div>
        {account.status === "restricted" && <p className="max-w-prose text-sm text-muted-foreground text-pretty">{t("admin.status.restrictionEffect")}</p>}
        {status.lock && <Alert><LockIcon /><AlertDescription>{status.lock}</AlertDescription></Alert>}
      </CardContent>
      {status.actions.length > 0 && (
        <CardFooter className="flex-wrap gap-2">
          {status.actions.map((a) => {
            const Icon = icons[a.kind]
            return <Button key={a.kind} variant={a.destructive ? "destructive" : "outline"} disabled={!!status.lock} onClick={() => status.open(a.kind)}><Icon data-icon="inline-start" />{t(`admin.status.actions.${a.kind}`)}</Button>
          })}
        </CardFooter>
      )}
    </Card>
  )
}

function StatusDialog({ kind, account, onClose, onDone }: { kind: StatusKind | null; account: AccountOut; onClose: () => void; onDone: (a: AccountOut) => void }) {
  const { t } = useI18n()
  const message = useAdminError()
  const { ensureSecure } = useSecureSession()
  const [reason, setReason] = React.useState("")
  const [until, setUntil] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => { if (kind) { setReason(""); setUntil(""); setError(null) } }, [kind])
  const last = React.useRef<StatusKind>("restrict")
  if (kind) last.current = kind
  const k = last.current

  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!reason.trim()) { setError(t("admin.status.reasonRequired")); return }
    if ((k === "ban" || k === "unban") && !(await ensureSecure())) return
    setBusy(true); setError(null)
    try {
      let confirmation: unknown
      if (k === "ban") {
        const { handle, options } = await call<{ handle: string; options: unknown }>("POST", "/v1/auth/confirmations", { action: "users:ban", target: account.id })
        confirmation = { handle, credential: await signChallenge(options) }
      }
      const body = {
        status: k === "ban" ? "banned" : k === "restrict" ? "restricted" : "active", reason: reason.trim(),
        ...(k === "restrict" && until ? { until: new Date(`${until}T23:59:59`).toISOString() } : {}),
        ...(confirmation ? { confirmation } : {}),
      }
      const next = await call<AccountOut>("POST", `/v1/accounts/${account.id}/status`, body)
      toast.success(t(`admin.status.done.${k}`))
      onDone(next)
    } catch (err) {
      if (!cancelled(err)) setError(message(err))
      else setError(t("admin.status.keyCancelled"))
    } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!kind} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t(`admin.status.dialog.${k}.title`)}</DialogTitle>
            <DialogDescription>{t(`admin.status.dialog.${k}.description`, { name: accountName(account, t("admin.accounts.unnamed")) })}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor="status-reason">{t("common.reason")}</FieldLabel>
              <Textarea id="status-reason" value={reason} maxLength={500} rows={3} onChange={(e) => setReason(e.target.value)} placeholder={t("common.reasonPlaceholder")} aria-invalid={!!error || undefined} />
              <FieldDescription>{t("admin.status.reasonHint")}</FieldDescription>
            </Field>
            {k === "restrict" && (
              <Field>
                <FieldLabel htmlFor="status-until">{t("admin.status.until")}</FieldLabel>
                <Input id="status-until" type="date" value={until} min={day(1)} max={day(365)} onChange={(e) => setUntil(e.target.value)} />
                <FieldDescription>{t("admin.status.untilHint")}</FieldDescription>
              </Field>
            )}
            {k === "ban" && <Alert><LockIcon /><AlertDescription>{t("admin.status.keyNotice")}</AlertDescription></Alert>}
            {error && <FieldError>{error}</FieldError>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>{t("common.cancel")}</Button>
            <Button type="submit" variant={k === "ban" ? "destructive" : "default"} disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}{t(`admin.status.actions.${k}`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ---------- Activity ---------- */

function ActivityCard({ account }: { account: AccountOut }) {
  const { t } = useI18n()
  const { me, has, can, needsSecure } = useSession()
  const self = me?.id === account.id
  const allowed = has("audit:read") || self
  const ready = can("audit:read") || self
  const log = useLoad(() => call<AuditPage>("GET", `/v1/audit${qs({ account_id: account.id, limit: 15 })}`), [account.id, ready], allowed && ready)
  const [entry, setEntry] = React.useState<AuditEntry | null>(null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin.account.activity.title")}</CardTitle>
        <CardDescription>{t("admin.account.activity.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!allowed ? (
          <Empty className="border"><EmptyHeader><EmptyTitle>{t("admin.account.activity.noAccess")}</EmptyTitle></EmptyHeader></Empty>
        ) : !ready && needsSecure("audit:read") ? (
          <SecureNotice permissions={["audit:read"]} />
        ) : log.error ? <LoadError error={log.error} onRetry={log.reload} />
        : !log.data ? <PageSkeleton />
        : log.data.items.length === 0 ? (
          <Empty className="border"><EmptyHeader><EmptyTitle>{t("admin.account.activity.empty")}</EmptyTitle></EmptyHeader></Empty>
        ) : (
          <>
            <div className="rounded-2xl border"><AuditTable items={log.data.items} onSelect={setEntry} compact /></div>
            {has("audit:read") && <Button variant="link" className="w-fit px-0" asChild><a href={`/equipe/journal?account_id=${account.id}`}>{t("admin.account.activity.all")}</a></Button>}
          </>
        )}
      </CardContent>
      <AuditSheet entry={entry} onClose={() => setEntry(null)} />
    </Card>
  )
}
