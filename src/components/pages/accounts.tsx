/* /equipe/comptes: every account, with its highest role and status (GET /v1/accounts, users:read). */
import * as React from "react"
import { SearchIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { AccountAvatar, accountName, highestRole, RoleBadge, StatusBadge } from "@/components/admin/bits"
import { LoadError, PageGate, PageSkeleton } from "@/components/admin/guard"
import { useLoad, useAdminError } from "@/components/admin/use-load"
import type { AccountOut, Role } from "@/components/admin/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"
import { toast } from "sonner"

const PAGE = 50

export function AccountsPage(props: PageProps) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="accounts" breadcrumb={[{ key: "nav.accounts" }]}>
      <Accounts />
    </AppShell>
  )
}

function Accounts() {
  const { t } = useI18n()
  return (
    <PageBody wide>
      <PageHeader title={t("admin.accounts.title")} description={t("admin.accounts.description")} />
      <PageGate permission="users:read"><AccountList /></PageGate>
    </PageBody>
  )
}

function AccountList() {
  const { t, f } = useI18n()
  const message = useAdminError()
  const [roleId, setRoleId] = React.useState("all")
  const [query, setQuery] = React.useState("")
  const [rows, setRows] = React.useState<AccountOut[]>([])
  const [more, setMore] = React.useState(false)
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading")
  const [error, setError] = React.useState<unknown>(null)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const search = React.useRef<HTMLInputElement>(null)
  const roles = useLoad(() => call<{ items: Role[] }>("GET", "/v1/roles"), [])

  const load = React.useCallback(async (after?: string) => {
    const page = await call<{ items: AccountOut[] }>("GET", `/v1/accounts${qs({ role_id: roleId === "all" ? null : roleId, after, limit: PAGE })}`)
    setMore(page.items.length === PAGE)
    return page.items
  }, [roleId])

  const start = React.useCallback(() => {
    setState("loading")
    load().then((items) => { setRows(items); setState("ready") }, (e) => { setError(e); setState("error") })
  }, [load])
  React.useEffect(start, [start])

  async function loadMore() {
    setLoadingMore(true)
    try { const items = await load(rows[rows.length - 1]?.id); setRows((r) => [...r, ...items]) }
    catch (e) { toast.error(message(e)) }
    finally { setLoadingMore(false) }
  }

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(target.tagName) && !target.isContentEditable) { e.preventDefault(); search.current?.focus() }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const q = query.trim().toLowerCase()
  const shown = q ? rows.filter((a) => `${a.display_name ?? ""} ${a.id} ${a.discord_id ?? ""}`.toLowerCase().includes(q)) : rows
  const filterable = (roles.data?.items ?? []).filter((r) => r.kind === "custom")

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <InputGroup className="sm:max-w-xs">
          <InputGroupAddon><SearchIcon /></InputGroupAddon>
          <InputGroupInput ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("admin.accounts.search")} aria-label={t("admin.accounts.search")} />
          <InputGroupAddon align="inline-end"><Kbd>/</Kbd></InputGroupAddon>
        </InputGroup>
        <Select value={roleId} onValueChange={setRoleId}>
          <SelectTrigger className="sm:w-52" aria-label={t("admin.accounts.filterRole")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("admin.accounts.allRoles")}</SelectItem>
              {filterable.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        {state === "ready" && <p className="text-sm text-muted-foreground tabular-nums sm:ml-auto">{t("common.results", { count: shown.length })}</p>}
      </div>

      {state === "loading" ? <PageSkeleton />
        : state === "error" ? <LoadError error={error} onRetry={start} />
        : shown.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>{t("admin.accounts.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("admin.accounts.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            {(q || roleId !== "all") && <Button variant="outline" onClick={() => { setQuery(""); setRoleId("all") }}>{t("common.clearFilters")}</Button>}
          </Empty>
        ) : (
          <div className="rounded-2xl border">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-background">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("admin.accounts.columns.account")}</TableHead>
                  <TableHead>{t("admin.accounts.columns.role")}</TableHead>
                  <TableHead>{t("admin.accounts.columns.status")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("admin.accounts.columns.discord")}</TableHead>
                  <TableHead className="hidden lg:table-cell">{t("admin.accounts.columns.created")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((a) => {
                  const role = highestRole(a)
                  return (
                    <TableRow key={a.id} className="cursor-pointer" onClick={() => { location.href = `/equipe/comptes/${a.id}` }}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <AccountAvatar name={a.display_name} />
                          <a href={`/equipe/comptes/${a.id}`} onClick={(e) => e.stopPropagation()} className="min-w-0 truncate font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none">{accountName(a, t("admin.accounts.unnamed"))}</a>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {a.is_owner && <Badge>{t("nav.owner")}</Badge>}
                          {role ? <RoleBadge role={role} /> : !a.is_owner && <Badge variant="outline">{t("admin.accounts.baseRole")}</Badge>}
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge status={a.status} /></TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">{a.discord_id ?? t("common.none")}</TableCell>
                      <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell" title={f.dateTime(a.created_at)}>{f.date(a.created_at)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      {state === "ready" && more && (
        <Button variant="outline" className="w-fit" onClick={loadMore} disabled={loadingMore}>
          {loadingMore && <Spinner data-icon="inline-start" />}{t("admin.accounts.more")}
        </Button>
      )}
    </div>
  )
}
