/* /registre: the reliability registry of sources (registry:read to view, registry:write to edit). */
import { AppShell, type PageProps } from "@/components/app/AppShell"
import { RegistryContent } from "@/components/sources/registry/registry-content"

export function RegistryPage({ locale, sidebarOpen }: PageProps) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="registry" breadcrumb={[{ key: "nav.registry" }]}>
      <RegistryContent />
    </AppShell>
  )
}
