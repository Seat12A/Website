/*
 * The left pane of the workspace: one search field holding the filters (search-filters.tsx), rows, "load more". Everything the visitor
 * chooses lives in `filters` (owned by the workspace, mirrored in the address); this pane only edits it.
 */
import * as React from "react"
import { TriangleAlertIcon, SearchXIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/react"
import { CaseRow, CaseRowSkeleton } from "./case-row"
import { filtersToSearch, isFiltered, type Filters } from "./filters"
import { SearchWithFilters } from "./search-filters"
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
  const { t } = useI18n()
  const filtered = isFiltered(filters)
  const clear = React.useCallback(() => onFilters({ q: "", veracity: [], claimType: [], contextNeed: "" }), [onFilters])
  const search = filtersToSearch(filters)
  const empty = !list.loading && !list.failed && list.items.length === 0

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* one field: the search and its filters typed inside it, as pills (search-filters.tsx) */}
      <div className="shrink-0 border-b p-3">
        <SearchWithFilters filters={filters} onFilters={onFilters} staff={staff} inputRef={searchRef} />
        <span aria-live="polite" className="sr-only">{list.loading || list.failed ? "" : t("common.results", { count: list.total })}</span>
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
