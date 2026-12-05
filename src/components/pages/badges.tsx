/* /badges: verification badges, requests, reports, affiliations, imports (badges:read to view, badges:manage to act). */
import { AppShell, type PageProps } from "@/components/app/AppShell"
import { BadgesContent } from "@/components/sources/badges/badges-content"

export function BadgesPage({ locale, sidebarOpen }: PageProps) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="badges" breadcrumb={[{ key: "nav.badges" }]}>
      <BadgesContent />
    </AppShell>
  )
}
