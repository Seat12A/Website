/* The registry list: toolbar filters sent to Tower (country, tier, active, q) and limit/offset pagination. */
import * as React from "react"
import { PlusIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { jurisdictionName } from "@/lib/format"
import { call, qs } from "@/lib/tower-browser"
import { CountryPicker } from "@/components/sources/country-picker"
import { ErrorAlert, PAGE_SIZE, Pager, SearchBox, TableSkeleton, optionLabel, useAsync, useDebounced } from "@/components/sources/kit"
import { EntryFormDialog } from "@/components/sources/registry/entry-form"
import { EntrySheet } from "@/components/sources/registry/entry-sheet"
import { KNOWN_TIERS, type RegistryEntry } from "@/components/sources/registry/model"
import { TierBadge } from "@/components/sources/registry/tier-badge"

export function RegistryTab() {
  const { t, locale } = useI18n()
  const { can } = useSession()
  const canWrite = can("registry:write")
  const [q, setQ] = React.useState("")
  const [country, setCountry] = React.useState<string | null>(null)
  const [tier, setTier] = React.useState("all")
  const [active, setActive] = React.useState<"active" | "inactive">("active")
  const [page, setPage] = React.useState(0)
  const [selected, setSelected] = React.useState<RegistryEntry | null>(null)
  const [creating, setCreating] = React.useState(false)
  const [seenTiers, setSeenTiers] = React.useState<string[]>([])
  const dq = useDebounced(q.trim())

  React.useEffect(() => setPage(0), [dq, country, tier, active])
  const list = useAsync(
    () => call<RegistryEntry[]>("GET", "/v1/registry" + qs({ q: dq, country, tier: tier === "all" ? null : tier, active: active === "active", limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE })),
    [dq, country, tier, active, page],
  )
  const rows = list.data?.slice(0, PAGE_SIZE) ?? []
  React.useEffect(() => {
    if (list.data) setSeenTiers((s) => [...new Set([...s, ...list.data!.map((r) => r.tier)])])
  }, [list.data])
  const extraTiers = seenTiers.filter((x) => !KNOWN_TIERS.includes(x))
  const filtered = !!dq || !!country || tier !== "all" || active !== "active"

  const update = (entry: RegistryEntry) => {
    list.setData((prev) => prev && prev.map((r) => (r.id === entry.id ? entry : r)))
    setSelected(entry)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder={t("sources.registry.searchPlaceholder")} label={t("sources.registry.search")} className="w-full sm:w-64" />
        <CountryPicker value={country} onChange={setCountry} placeholder={t("sources.registry.allCountries")} noneLabel={t("sources.registry.allCountries")} className="w-full justify-between font-normal sm:w-48" />
        <Select value={tier} onValueChange={setTier}>
          <SelectTrigger className="w-full sm:w-44" aria-label={t("sources.registry.fields.tier")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("sources.registry.allTiers")}</SelectItem>
              {[...KNOWN_TIERS, ...extraTiers].map((x) => <SelectItem key={x} value={x}>{optionLabel(t, locale, "registry.tiers", x)}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <ToggleGroup type="single" variant="outline" value={active} onValueChange={(v) => v && setActive(v as "active" | "inactive")} aria-label={t("sources.registry.fields.active")}>
          <ToggleGroupItem value="active">{t("sources.registry.active")}</ToggleGroupItem>
          <ToggleGroupItem value="inactive">{t("sources.registry.inactive")}</ToggleGroupItem>
        </ToggleGroup>
        {canWrite && (
          <Button className="sm:ml-auto" onClick={() => setCreating(true)}><PlusIcon data-icon="inline-start" />{t("sources.registry.add")}</Button>
        )}
      </div>

      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton />
        : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{filtered ? t("sources.registry.emptyFilteredTitle") : t("sources.registry.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{filtered ? t("sources.registry.emptyFilteredDescription") : t("sources.registry.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            {(filtered || canWrite) && (
              <EmptyContent>
                {filtered
                  ? <Button variant="outline" onClick={() => { setQ(""); setCountry(null); setTier("all"); setActive("active") }}>{t("common.clearFilters")}</Button>
                  : <Button onClick={() => setCreating(true)}><PlusIcon data-icon="inline-start" />{t("sources.registry.add")}</Button>}
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            {list.error && <ErrorAlert error={list.error} onRetry={list.reload} />}
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sources.registry.fields.domain")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.registry.fields.publisher")}</TableHead>
                    <TableHead>{t("sources.registry.fields.tier")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("sources.registry.fields.kind")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.registry.fields.country")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("sources.registry.fields.active")}</TableHead>
                    <TableHead className="hidden text-end lg:table-cell">{t("sources.registry.fields.version")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id} className="cursor-pointer" data-state={selected?.id === r.id ? "selected" : undefined} onClick={() => setSelected(r)}>
                      <TableCell className="h-11 max-w-56">
                        <button type="button" className="block max-w-full truncate text-start font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={(e) => { e.stopPropagation(); setSelected(r) }}>{r.domain}</button>
                        <span className="block truncate text-xs text-muted-foreground md:hidden">{r.publisher}</span>
                      </TableCell>
                      <TableCell className="hidden max-w-64 truncate md:table-cell">{r.publisher}</TableCell>
                      <TableCell><TierBadge tier={r.tier} /></TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{optionLabel(t, locale, "registry.kinds", r.kind)}</TableCell>
                      <TableCell className="hidden md:table-cell">{r.country ? jurisdictionName(t, locale, r.country) : <span className="text-muted-foreground">–</span>}</TableCell>
                      <TableCell className="hidden sm:table-cell"><Badge variant={r.active ? "secondary" : "outline"}>{r.active ? t("sources.registry.active") : t("sources.registry.inactive")}</Badge></TableCell>
                      <TableCell className="hidden text-end tabular-nums text-muted-foreground lg:table-cell">{r.version}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager page={page} hasNext={(list.data?.length ?? 0) > PAGE_SIZE} onPage={setPage} busy={list.loading} />
          </div>
        )}

      <EntrySheet entry={selected} onClose={() => setSelected(null)} canWrite={canWrite} extraTiers={extraTiers} onChange={update} />
      {canWrite && <EntryFormDialog open={creating} onOpenChange={setCreating} extraTiers={extraTiers} onSaved={(entry) => { list.reload(); setSelected(entry) }} />}
    </div>
  )
}
