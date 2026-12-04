/* /suivi: the watched accounts (watchlist:read to view, watchlist:write to change). */
import { AppShell, type PageProps } from "@/components/app/AppShell"
import { WatchlistContent } from "@/components/sources/watchlist/watchlist-content"

export function WatchlistPage({ locale, sidebarOpen }: PageProps) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="watchlist" breadcrumb={[{ key: "nav.watchlist" }]}>
      <WatchlistContent />
    </AppShell>
  )
}
