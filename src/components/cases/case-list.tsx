/*
 * The left pane of the workspace: search, filters, (team) status tabs, count, rows, "load more". Everything the visitor
 * chooses lives in `filters` (owned by the workspace, mirrored in the address); this pane only edits it.
 */
import * as React from "react"
import { ListFilterIcon, SearchIcon, XIcon, TriangleAlertIcon, SearchXIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { VerdictDot } from "@/components/cases/verdict-badge"
import { useI18n } from "@/i18n/react"
import { valueLabel, xPostId } from "@/lib/format"
import { CaseRow, CaseRowSkeleton } from "./case-row"
import {
  activeCount, CLAIM_TYPES, CONTEXT_NEEDS, filtersToSearch, isFiltered, SORTS, STATUS_TABS, VERACITIES, type Filters,
} from "./filters"
import type { ListState } from "./use-case-data"

interface ListProps {
  filters: Filters
  onFilters: (next: Partial<Filters>) => void
  list: ListState
  selectedId: string | null
  staff: boolean
  searchRef: React.RefObject<HTMLInputElement | null>
  onOpen: (id: string, e: React.MouseEvent) => void
  onHover: (id: string) => void
  onLoadMore: () => void
}

export function CaseList({ filters, onFilters, list, selectedId, staff, searchRef, onOpen, onHover, onLoadMore }: ListProps) {
  const { t, locale } = useI18n()
  const filtered = isFiltered(filters)
  const clear = React.useCallback(() => onFilters({ q: "", veracity: [], claimType: [], contextNeed: "" }), [onFilters])
  const search = filtersToSearch(filters)
  const empty = !list.loading && !list.failed && list.items.length === 0

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
        <SearchField filters={filters} onFilters={onFilters} inputRef={searchRef} />
        <FilterMenu filters={filters} onFilters={onFilters} onClear={clear} />
      </div>

      {staff && (
        <div className="shrink-0 overflow-x-auto border-b px-3 py-2 [scrollbar-width:none]">
          <ToggleGroup
            type="single" size="sm" spacing={1} value={filters.status} aria-label={t("cases.list.statusLabel")}
            onValueChange={(v) => v && onFilters({ status: v })} className="w-max"
          >
            {STATUS_TABS.map((s) => (
              <ToggleGroupItem key={s} value={s} className="data-[state=on]:bg-accent">
                {s === "all" ? t("cases.list.statusAll") : valueLabel(t, locale, "caseStatus", s)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}

      <ActiveFilters filters={filters} onFilters={onFilters} />

      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b px-4 text-xs text-muted-foreground">
        <span aria-live="polite" className="tabular-nums">
          {list.loading ? t("common.loading") : list.failed ? "" : t("common.results", { count: list.total })}
        </span>
        {filtered && <Button variant="ghost" size="xs" onClick={clear}>{t("common.clearFilters")}</Button>}
      </div>

      <nav aria-label={t("cases.list.label")} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {list.failed && (
          <div className="p-4">
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertTitle>{t("cases.list.failedTitle")}</AlertTitle>
              <AlertDescription>{t("cases.list.failedDescription")}</AlertDescription>
            </Alert>
          </div>
        )}
        {list.loading && list.items.length === 0 ? (
          <ul>{Array.from({ length: 8 }, (_, i) => <CaseRowSkeleton key={i} />)}</ul>
        ) : (
          <ul className={list.loading ? "opacity-60 transition-opacity" : undefined}>
            {list.items.map((c) => (
              <CaseRow key={c.short_id} item={c} selected={c.short_id === selectedId} href={`/fact-checks/${c.short_id}${search}`}
                staff={staff} onOpen={onOpen} onHover={onHover} />
            ))}
          </ul>
        )}
        {empty && (
          <Empty className="p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon"><SearchXIcon /></EmptyMedia>
              <EmptyTitle>{filtered ? t("cases.list.emptyTitle") : t("cases.list.noneTitle")}</EmptyTitle>
              <EmptyDescription>{filtered ? t("cases.list.emptyDescription") : t("cases.list.noneDescription")}</EmptyDescription>
            </EmptyHeader>
            {filtered && <EmptyContent><Button variant="outline" size="sm" onClick={clear}>{t("common.clearFilters")}</Button></EmptyContent>}
          </Empty>
        )}
        {list.page < list.pages && !list.loading && (
          <div className="flex justify-center p-4">
            <Button variant="outline" size="sm" onClick={onLoadMore} disabled={list.loadingMore}>
              {list.loadingMore && <Spinner data-icon="inline-start" />}
              {t("cases.list.loadMore")}
            </Button>
          </div>
        )}
      </nav>
    </div>
  )
}

/* ---------- search ---------- */

function SearchField({ filters, onFilters, inputRef }: { filters: Filters; onFilters: ListProps["onFilters"]; inputRef: ListProps["searchRef"] }) {
  const { t } = useI18n()
  const [value, setValue] = React.useState(filters.q)
  const [focused, setFocused] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  /* the address changed (back button, "clear filters"): follow it */
  React.useEffect(() => { setValue(filters.q) }, [filters.q])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const change = (v: string) => {
    setValue(v)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onFilters({ q: v.trim().replace(/\s+/g, " ") }), 250)
  }
  const commit = (v: string) => { clearTimeout(timer.current); onFilters({ q: v.trim().replace(/\s+/g, " ") }) }

  return (
    <InputGroup className="h-9 min-w-0 flex-1" role="search">
      <InputGroupAddon><SearchIcon /></InputGroupAddon>
      <InputGroupInput
        ref={inputRef} type="search" value={value} maxLength={2000} autoComplete="off" spellCheck={false}
        placeholder={t("cases.list.searchPlaceholder")} aria-label={t("cases.list.searchLabel")} aria-keyshortcuts="/"
        onChange={(e) => change(e.target.value)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) { e.preventDefault(); setValue(""); commit("") }
          else if (e.key === "Enter") {
            /* a pasted link to an X post is not a search: it asks for the verdicts on that post */
            const id = xPostId(value)
            if (id) location.assign(`/post/x/${id}`)
            else commit(value)
          }
        }}
        className="[&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label={t("cases.list.clearSearch")} onClick={() => { setValue(""); commit(""); inputRef.current?.focus() }}>
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      ) : !focused ? (
        <InputGroupAddon align="inline-end"><Kbd>/</Kbd></InputGroupAddon>
      ) : null}
    </InputGroup>
  )
}

/* ---------- filters ---------- */

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

function FilterMenu({ filters, onFilters, onClear }: { filters: Filters; onFilters: ListProps["onFilters"]; onClear: () => void }) {
  const { t, locale } = useI18n()
  const count = activeCount(filters)
  /* a multi-choice menu stays open while the visitor ticks several values */
  const keepOpen = (e: Event) => e.preventDefault()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={t("cases.list.filters")} className="shrink-0">
          <ListFilterIcon data-icon="inline-start" />
          {count > 0 ? <span className="tabular-nums">{count}</span> : <span className="max-sm:sr-only">{t("common.filter")}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{t("cases.list.verdict")}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuGroup>
                {VERACITIES.map((v) => (
                  <DropdownMenuCheckboxItem key={v} checked={filters.veracity.includes(v)} onSelect={keepOpen}
                    onCheckedChange={() => onFilters({ veracity: toggle(filters.veracity, v) })}>
                    <span data-veracity={v} className="flex items-center gap-2"><VerdictDot veracity={v} />{valueLabel(t, locale, "veracity", v)}</span>
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{t("cases.list.context")}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup value={filters.contextNeed} onValueChange={(v) => onFilters({ contextNeed: v })}>
                <DropdownMenuRadioItem value="">{t("cases.list.contextAny")}</DropdownMenuRadioItem>
                {CONTEXT_NEEDS.map((v) => <DropdownMenuRadioItem key={v} value={v}>{valueLabel(t, locale, "contextNeed", v)}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{t("cases.list.claimType")}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-80 w-64 overflow-y-auto">
              <DropdownMenuGroup>
                {CLAIM_TYPES.map((v) => (
                  <DropdownMenuCheckboxItem key={v} checked={filters.claimType.includes(v)} onSelect={keepOpen}
                    onCheckedChange={() => onFilters({ claimType: toggle(filters.claimType, v) })}>
                    {valueLabel(t, locale, "claimTypes", v)}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("cases.list.sort")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={filters.sort} onValueChange={(v) => onFilters({ sort: v as Filters["sort"] })}>
            {SORTS.map((s) => (
              <DropdownMenuRadioItem key={s} value={s} disabled={s === "relevance" && !filters.q}>{t(`cases.list.sorts.${s}`)}</DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {(count > 0 || filters.q) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup><DropdownMenuItem onSelect={onClear}>{t("common.clearFilters")}</DropdownMenuItem></DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ActiveFilters({ filters, onFilters }: { filters: Filters; onFilters: ListProps["onFilters"] }) {
  const { t, locale } = useI18n()
  const chips: { key: string; label: React.ReactNode; text: string; remove: () => void }[] = [
    ...filters.veracity.map((v) => ({
      key: `v-${v}`, text: valueLabel(t, locale, "veracity", v), remove: () => onFilters({ veracity: filters.veracity.filter((x) => x !== v) }),
      label: <span data-veracity={v} className="flex items-center gap-1.5"><VerdictDot veracity={v} />{valueLabel(t, locale, "veracity", v)}</span>,
    })),
    ...(filters.contextNeed ? [{
      key: "c", text: valueLabel(t, locale, "contextNeed", filters.contextNeed), label: valueLabel(t, locale, "contextNeed", filters.contextNeed),
      remove: () => onFilters({ contextNeed: "" }),
    }] : []),
    ...filters.claimType.map((v) => ({
      key: `t-${v}`, text: valueLabel(t, locale, "claimTypes", v), label: valueLabel(t, locale, "claimTypes", v),
      remove: () => onFilters({ claimType: filters.claimType.filter((x) => x !== v) }),
    })),
  ]
  if (chips.length === 0) return null
  return (
    <ul className="flex shrink-0 flex-wrap gap-1.5 border-b px-4 py-2" aria-label={t("cases.list.activeFilters")}>
      {chips.map((c) => (
        <li key={c.key}>
          <Badge variant="secondary" className="h-6 gap-1 pr-1 pl-2 font-normal">
            {c.label}
            <button type="button" aria-label={t("cases.list.removeFilter", { label: c.text })} onClick={c.remove}
              className="flex size-4 items-center justify-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring">
              <XIcon />
            </button>
          </Badge>
        </li>
      ))}
    </ul>
  )
}
