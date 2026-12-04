/*
 * /suivi: the watched accounts (GET/POST/PATCH /v1/watched-accounts). An account is identified by platform and native
 * id; one added by handle has no id until the radar resolves it, so the handle is shown (marked) only until then.
 * Edits send the row's `version` (optimistic lock).
 */
import * as React from "react"
import { EyeIcon, MoreHorizontalIcon, PencilIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { PageBody, PageHeader } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { valueLabel } from "@/lib/format"
import { call, qs } from "@/lib/tower-browser"
import { ErrorAlert, PAGE_SIZE, PageGate, Pager, TableSkeleton, optionLabel, orNull, useAsync, useErrorText } from "@/components/sources/kit"

interface Watched { public_id: string; platform: string; external_id: string | null; handle: string | null; category: string; priority: number; active: boolean; note: string | null; version: number }

/* Closed list of public roles (never a political side): docs/tower/api-reference.md, PublicRole. */
const ROLES = ["head_of_state_or_government", "minister", "member_of_parliament", "elected_official", "candidate", "political_party", "public_institution", "media_outlet", "journalist", "public_figure", "other"]
const PLATFORMS = ["x", "bluesky", "threads", "mastodon", "youtube", "tiktok", "telegram", "web"]

export function WatchlistContent() {
  const { t } = useI18n()
  return (
    <PageBody wide>
      <PageHeader title={t("sources.watchlist.title")} description={t("sources.watchlist.description")} />
      <PageGate permission="watchlist:read"><Watchlist /></PageGate>
    </PageBody>
  )
}

function Watchlist() {
  const { t, locale } = useI18n()
  const text = useErrorText()
  const { can } = useSession()
  const canWrite = can("watchlist:write")
  const [active, setActive] = React.useState<"all" | "active" | "inactive">("all")
  const [platform, setPlatform] = React.useState("all")
  const [page, setPage] = React.useState(0)
  const [editing, setEditing] = React.useState<Watched | null>(null)
  const [adding, setAdding] = React.useState(false)
  const [pending, setPending] = React.useState<Set<string>>(new Set())
  React.useEffect(() => setPage(0), [active, platform])
  const list = useAsync(
    () => call<Watched[]>("GET", "/v1/watched-accounts" + qs({ active: active === "all" ? null : active === "active", platform: platform === "all" ? null : platform, limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE })),
    [active, platform, page],
  )
  const rows = list.data?.slice(0, PAGE_SIZE) ?? []
  const filtered = active !== "all" || platform !== "all"
  const replace = (w: Watched) => list.setData((prev) => prev && prev.map((r) => (r.public_id === w.public_id ? w : r)))

  /* Optimistic switch: show the new state at once, put it back if Tower refuses. */
  async function toggle(w: Watched, next: boolean) {
    replace({ ...w, active: next })
    setPending((s) => new Set(s).add(w.public_id))
    try { replace(await call<Watched>("PATCH", `/v1/watched-accounts/${w.public_id}`, { version: w.version, active: next })) }
    catch (err) { replace(w); toast.error(text(err)); list.reload() }
    finally { setPending((s) => { const n = new Set(s); n.delete(w.public_id); return n }) }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup type="single" variant="outline" value={active} onValueChange={(v) => v && setActive(v as typeof active)} aria-label={t("sources.watchlist.fields.active")}>
          <ToggleGroupItem value="all">{t("sources.watchlist.filterAll")}</ToggleGroupItem>
          <ToggleGroupItem value="active">{t("sources.watchlist.filterActive")}</ToggleGroupItem>
          <ToggleGroupItem value="inactive">{t("sources.watchlist.filterInactive")}</ToggleGroupItem>
        </ToggleGroup>
        <Select value={platform} onValueChange={setPlatform}>
          <SelectTrigger className="w-full sm:w-44" aria-label={t("sources.watchlist.fields.platform")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("sources.watchlist.allPlatforms")}</SelectItem>
              {PLATFORMS.map((p) => <SelectItem key={p} value={p}>{valueLabel(t, locale, "platforms", p)}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        {canWrite && <Button className="sm:ml-auto" onClick={() => setAdding(true)}><PlusIcon data-icon="inline-start" />{t("sources.watchlist.add")}</Button>}
      </div>

      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton />
        : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><EyeIcon /></EmptyMedia>
              <EmptyTitle>{filtered ? t("sources.watchlist.emptyFilteredTitle") : t("sources.watchlist.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{filtered ? t("sources.watchlist.emptyFilteredDescription") : t("sources.watchlist.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {filtered
                ? <Button variant="outline" onClick={() => { setActive("all"); setPlatform("all") }}>{t("common.clearFilters")}</Button>
                : canWrite && <Button onClick={() => setAdding(true)}><PlusIcon data-icon="inline-start" />{t("sources.watchlist.add")}</Button>}
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            {list.error && <ErrorAlert error={list.error} onRetry={list.reload} />}
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sources.watchlist.fields.account")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("sources.watchlist.fields.platform")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.watchlist.fields.category")}</TableHead>
                    <TableHead className="hidden text-end md:table-cell">{t("sources.watchlist.fields.priority")}</TableHead>
                    <TableHead>{t("sources.watchlist.fields.active")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("sources.watchlist.fields.note")}</TableHead>
                    {canWrite && <TableHead className="w-10"><span className="sr-only">{t("common.more")}</span></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((w) => (
                    <TableRow key={w.public_id}>
                      <TableCell className="h-11 max-w-56">
                        {w.external_id ? (
                          <>
                            <span className="block truncate font-medium tabular-nums">{w.external_id}</span>
                            {w.handle && <span className="block truncate text-xs text-muted-foreground">{t("sources.watchlist.storedHandle", { handle: w.handle })}</span>}
                          </>
                        ) : (
                          <>
                            <span className="block truncate font-medium">{w.handle}</span>
                            <Badge variant="outline">{t("sources.watchlist.unresolved")}</Badge>
                          </>
                        )}
                        <span className="block text-xs text-muted-foreground sm:hidden">{valueLabel(t, locale, "platforms", w.platform)}</span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{valueLabel(t, locale, "platforms", w.platform)}</TableCell>
                      <TableCell className="hidden md:table-cell">{optionLabel(t, locale, "watchlist.roles", w.category)}</TableCell>
                      <TableCell className="hidden text-end tabular-nums md:table-cell">{w.priority}</TableCell>
                      <TableCell>
                        <Switch checked={w.active} disabled={!canWrite || pending.has(w.public_id)} onCheckedChange={(v) => toggle(w, v)}
                          aria-label={t("sources.watchlist.toggleLabel", { account: w.external_id ?? w.handle ?? "" })} />
                      </TableCell>
                      <TableCell className="hidden max-w-64 truncate text-muted-foreground lg:table-cell">{w.note}</TableCell>
                      {canWrite && (
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={t("common.more")}><MoreHorizontalIcon /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuGroup>
                                <DropdownMenuItem onSelect={() => setEditing(w)}><PencilIcon />{t("common.edit")}</DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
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

      {canWrite && <AddDialog open={adding} onOpenChange={setAdding} onSaved={() => { setPage(0); list.reload() }} />}
      {canWrite && <EditDialog account={editing} onClose={() => setEditing(null)} onSaved={replace} />}
    </div>
  )
}

function RoleSelect({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const { t, locale } = useI18n()
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}><SelectValue placeholder={t("sources.watchlist.categoryPlaceholder")} /></SelectTrigger>
      <SelectContent><SelectGroup>{ROLES.map((r) => <SelectItem key={r} value={r}>{optionLabel(t, locale, "watchlist.roles", r)}</SelectItem>)}</SelectGroup></SelectContent>
    </Select>
  )
}

/* -100..100, whole number. */
const priorityOk = (s: string) => /^-?\d{1,3}$/.test(s.trim()) && Math.abs(Number(s)) <= 100

function AddDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const { t, locale } = useI18n()
  const text = useErrorText()
  const [platform, setPlatform] = React.useState("x")
  const [by, setBy] = React.useState<"external_id" | "handle">("external_id")
  const [who, setWho] = React.useState("")
  const [category, setCategory] = React.useState("")
  const [priority, setPriority] = React.useState("0")
  const [note, setNote] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [touched, setTouched] = React.useState(false)
  const uid = React.useId()
  React.useEffect(() => { if (open) { setPlatform("x"); setBy("external_id"); setWho(""); setCategory(""); setPriority("0"); setNote(""); setError(null); setTouched(false) } }, [open])
  const bad = { who: !who.trim(), category: !category, priority: !priorityOk(priority) }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTouched(true)
    if (Object.values(bad).some(Boolean)) return
    setBusy(true); setError(null)
    try {
      await call("POST", "/v1/watched-accounts", { platform, [by]: who.trim().replace(/^@/, ""), category, priority: Number(priority), note: orNull(note) })
      toast.success(t("sources.watchlist.toast.added")); onSaved(); onOpenChange(false)
    } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("sources.watchlist.add")}</DialogTitle>
            <DialogDescription>{t("sources.watchlist.addDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${uid}-platform`}>{t("sources.watchlist.fields.platform")}</FieldLabel>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger id={`${uid}-platform`} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{PLATFORMS.map((p) => <SelectItem key={p} value={p}>{valueLabel(t, locale, "platforms", p)}</SelectItem>)}</SelectGroup></SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel>{t("sources.watchlist.identifyBy")}</FieldLabel>
              <ToggleGroup type="single" variant="outline" value={by} onValueChange={(v) => v && setBy(v as typeof by)} className="w-full">
                <ToggleGroupItem value="external_id" className="flex-1">{t("sources.watchlist.byId")}</ToggleGroupItem>
                <ToggleGroupItem value="handle" className="flex-1">{t("sources.watchlist.byHandle")}</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <Field data-invalid={touched && bad.who || undefined}>
              <FieldLabel htmlFor={`${uid}-who`}>{by === "external_id" ? t("sources.watchlist.fields.externalId") : t("sources.watchlist.fields.handle")}</FieldLabel>
              <Input id={`${uid}-who`} value={who} onChange={(e) => setWho(e.target.value)} maxLength={512} autoComplete="off" aria-invalid={touched && bad.who || undefined} className={by === "external_id" ? "tabular-nums" : undefined} />
              <FieldDescription>{by === "external_id" ? t("sources.watchlist.idHelp") : t("sources.watchlist.handleHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={touched && bad.category || undefined}>
              <FieldLabel htmlFor={`${uid}-cat`}>{t("sources.watchlist.fields.category")}</FieldLabel>
              <RoleSelect id={`${uid}-cat`} value={category} onChange={setCategory} invalid={touched && bad.category} />
              <FieldDescription>{t("sources.watchlist.categoryHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={touched && bad.priority || undefined}>
              <FieldLabel htmlFor={`${uid}-prio`}>{t("sources.watchlist.fields.priority")}</FieldLabel>
              <Input id={`${uid}-prio`} type="number" inputMode="numeric" min={-100} max={100} value={priority} onChange={(e) => setPriority(e.target.value)} aria-invalid={touched && bad.priority || undefined} className="tabular-nums" />
              <FieldDescription>{t("sources.watchlist.priorityHelp")}</FieldDescription>
            </Field>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor={`${uid}-note`}>{t("sources.watchlist.fields.note")}</FieldLabel>
              <Textarea id={`${uid}-note`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} />
              {error && <FieldError>{error}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("sources.watchlist.addConfirm")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditDialog({ account, onClose, onSaved }: { account: Watched | null; onClose: () => void; onSaved: (w: Watched) => void }) {
  const { t } = useI18n()
  const text = useErrorText()
  const last = React.useRef<Watched | null>(null)
  if (account) last.current = account
  const w = account ?? last.current
  const [category, setCategory] = React.useState("")
  const [priority, setPriority] = React.useState("0")
  const [note, setNote] = React.useState("")
  const [handle, setHandle] = React.useState("")
  const [active, setActive] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const uid = React.useId()
  React.useEffect(() => {
    if (account) { setCategory(account.category); setPriority(String(account.priority)); setNote(account.note ?? ""); setHandle(account.handle ?? ""); setActive(account.active); setError(null) }
  }, [account])
  const changes: Record<string, unknown> = {}
  if (w) {
    if (category !== w.category) changes.category = category
    if (priorityOk(priority) && Number(priority) !== w.priority) changes.priority = Number(priority)
    if (note.trim() !== (w.note ?? "")) changes.note = orNull(note)
    if (handle.trim() !== (w.handle ?? "") && handle.trim()) changes.handle = handle.trim().replace(/^@/, "")
    if (active !== w.active) changes.active = active
  }
  const nothing = Object.keys(changes).length === 0
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!w || nothing || !priorityOk(priority)) return
    setBusy(true); setError(null)
    try {
      onSaved(await call<Watched>("PATCH", `/v1/watched-accounts/${w.public_id}`, { version: w.version, ...changes }))
      toast.success(t("sources.watchlist.toast.updated")); onClose()
    } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }
  return (
    <Dialog open={!!account} onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("sources.watchlist.editTitle")}</DialogTitle>
            <DialogDescription className="tabular-nums">{w?.external_id ?? w?.handle}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${uid}-cat`}>{t("sources.watchlist.fields.category")}</FieldLabel>
              <RoleSelect id={`${uid}-cat`} value={category} onChange={setCategory} />
            </Field>
            <Field data-invalid={!priorityOk(priority) || undefined}>
              <FieldLabel htmlFor={`${uid}-prio`}>{t("sources.watchlist.fields.priority")}</FieldLabel>
              <Input id={`${uid}-prio`} type="number" inputMode="numeric" min={-100} max={100} value={priority} onChange={(e) => setPriority(e.target.value)} aria-invalid={!priorityOk(priority) || undefined} className="tabular-nums" />
              <FieldDescription>{t("sources.watchlist.priorityHelp")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-handle`}>{t("sources.watchlist.fields.handle")}</FieldLabel>
              <Input id={`${uid}-handle`} value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={512} autoComplete="off" />
              <FieldDescription>{t("sources.watchlist.handleInfo")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${uid}-note`}>{t("sources.watchlist.fields.note")}</FieldLabel>
              <Textarea id={`${uid}-note`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} />
            </Field>
            <Field orientation="horizontal" data-invalid={!!error || undefined}>
              <Switch id={`${uid}-active`} checked={active} onCheckedChange={setActive} />
              <FieldLabel htmlFor={`${uid}-active`}>{t("sources.watchlist.fields.active")}</FieldLabel>
            </Field>
            {error && <Field data-invalid><FieldError>{error}</FieldError></Field>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy || nothing}>{busy && <Spinner data-icon="inline-start" />}{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
