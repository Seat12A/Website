/* Badge list with status and category filters; a row opens the account's badge in a side panel. */
import * as React from "react"
import { PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"
import { ErrorAlert, PAGE_SIZE, Pager, TableSkeleton, optionLabel, useAsync } from "@/components/sources/kit"
import { BadgeFormDialog } from "@/components/sources/badges/badge-form"
import { BadgeSheet } from "@/components/sources/badges/badge-sheet"
import { CategoryLabel, useCategories } from "@/components/sources/badges/categories"
import { Account, StatusBadge } from "@/components/sources/badges/shared"
import { badgeRow, SOURCES, type AccountRef } from "@/components/sources/badges/model"

export function BadgesTab({ target, onTarget }: { target: AccountRef | null; onTarget: (a: AccountRef | null) => void }) {
  const { t, f, locale } = useI18n()
  const { can } = useSession()
  const canManage = can("badges:manage")
  const cats = useCategories()
  const [status, setStatus] = React.useState<"active" | "revoked" | "blocked">("active")
  const [category, setCategory] = React.useState("all")
  const [source, setSource] = React.useState("all")
  const [page, setPage] = React.useState(0)
  const [granting, setGranting] = React.useState(false)
  React.useEffect(() => setPage(0), [status, category, source])
  const list = useAsync(async () => (await call<any[]>("GET", "/v1/badges" + qs({ status, category: category === "all" ? null : category, source: source === "all" ? null : source, limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE }))).map(badgeRow), [status, category, source, page])
  const rows = list.data?.slice(0, PAGE_SIZE) ?? []
  const filtered = category !== "all" || source !== "all"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup type="single" variant="outline" value={status} onValueChange={(v) => v && setStatus(v as typeof status)} aria-label={t("sources.badges.fields.status")}>
          {(["active", "revoked", "blocked"] as const).map((s) => <ToggleGroupItem key={s} value={s}>{t(`sources.badges.status.${s}`)}</ToggleGroupItem>)}
        </ToggleGroup>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full sm:w-48" aria-label={t("sources.badges.fields.category")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("sources.badges.allCategories")}</SelectItem>
              {cats.map((c) => <SelectItem key={c.category} value={c.category}><CategoryLabel category={c.category} /></SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select value={source} onValueChange={setSource}>
          <SelectTrigger className="w-full sm:w-44" aria-label={t("sources.badges.fields.source")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("sources.badges.allSources")}</SelectItem>
              {SOURCES.map((s) => <SelectItem key={s} value={s}>{optionLabel(t, locale, "badges.sources", s)}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        {canManage && <Button className="sm:ml-auto" onClick={() => setGranting(true)}><PlusIcon data-icon="inline-start" />{t("sources.badges.grantTitle")}</Button>}
      </div>
      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton />
        : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("sources.badges.badgesEmptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("sources.badges.badgesEmptyDescription")}</EmptyDescription>
            </EmptyHeader>
            {filtered && <EmptyContent><Button variant="outline" onClick={() => { setCategory("all"); setSource("all") }}>{t("common.clearFilters")}</Button></EmptyContent>}
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sources.badges.fields.account")}</TableHead>
                    <TableHead>{t("sources.badges.fields.category")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("sources.badges.fields.status")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.badges.fields.source")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("sources.badges.fields.updated")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((b) => (
                    <TableRow key={b.public_id ?? `${b.account.platform}/${b.account.external_id}`} className="cursor-pointer" data-state={target?.external_id === b.account.external_id && target.platform === b.account.platform ? "selected" : undefined} onClick={() => onTarget(b.account)}>
                      <TableCell className="h-11 max-w-60">
                        <button type="button" className="block max-w-full text-start underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={(e) => { e.stopPropagation(); onTarget(b.account) }}>
                          <Account a={{ ...b.account, label: b.label ?? b.account.label }} />
                        </button>
                      </TableCell>
                      <TableCell><CategoryLabel category={b.category} /></TableCell>
                      <TableCell className="hidden sm:table-cell"><StatusBadge status={b.status} group="status" /></TableCell>
                      <TableCell className="hidden md:table-cell"><Badge variant="outline">{optionLabel(t, locale, "badges.sources", b.source)}</Badge></TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{f.relative(b.updated_at ?? b.granted_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager page={page} hasNext={(list.data?.length ?? 0) > PAGE_SIZE} onPage={setPage} busy={list.loading} />
          </div>
        )}
      <BadgeSheet account={target} onClose={() => onTarget(null)} onChanged={list.reload} />
      {canManage && <BadgeFormDialog open={granting} onOpenChange={setGranting} onSaved={(a) => { list.reload(); onTarget(a) }} />}
    </div>
  )
}
