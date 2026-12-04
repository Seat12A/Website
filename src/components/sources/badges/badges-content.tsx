import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageBody, PageHeader } from "@/components/app/AppShell"
import { useI18n } from "@/i18n/react"
import { PageGate } from "@/components/sources/kit"
import { AffiliationsTab } from "@/components/sources/badges/affiliations-tab"
import { BadgesTab } from "@/components/sources/badges/badges-tab"
import { CategoriesProvider } from "@/components/sources/badges/categories"
import { ImportsTab } from "@/components/sources/badges/imports-tab"
import type { AccountRef } from "@/components/sources/badges/model"
import { ReportsTab } from "@/components/sources/badges/reports-tab"
import { RequestsTab } from "@/components/sources/badges/requests-tab"

export function BadgesContent() {
  const { t } = useI18n()
  const [tab, setTab] = React.useState("requests")
  const [target, setTarget] = React.useState<AccountRef | null>(null)
  const [pending, setPending] = React.useState<number | null>(null)
  const [open, setOpen] = React.useState<number | null>(null)
  const count = (n: number | null) => n ? <Badge variant="secondary" className="ml-1.5 tabular-nums">{n}</Badge> : null
  return (
    <PageBody wide>
      <PageHeader title={t("sources.badges.title")} description={t("sources.badges.description")} />
      <PageGate permission="badges:read">
        <CategoriesProvider>
          <Tabs value={tab} onValueChange={setTab} className="gap-6">
            <TabsList className="max-w-full overflow-x-auto">
              <TabsTrigger value="requests">{t("sources.badges.tabRequests")}{count(pending)}</TabsTrigger>
              <TabsTrigger value="reports">{t("sources.badges.tabReports")}{count(open)}</TabsTrigger>
              <TabsTrigger value="badges">{t("sources.badges.tabBadges")}</TabsTrigger>
              <TabsTrigger value="affiliations">{t("sources.badges.tabAffiliations")}</TabsTrigger>
              <TabsTrigger value="imports">{t("sources.badges.tabImports")}</TabsTrigger>
            </TabsList>
            <TabsContent value="requests"><RequestsTab onCount={setPending} /></TabsContent>
            <TabsContent value="reports"><ReportsTab onCount={setOpen} onOpenBadge={(a) => { setTarget(a); setTab("badges") }} /></TabsContent>
            <TabsContent value="badges"><BadgesTab target={target} onTarget={setTarget} /></TabsContent>
            <TabsContent value="affiliations"><AffiliationsTab /></TabsContent>
            <TabsContent value="imports"><ImportsTab /></TabsContent>
          </Tabs>
        </CategoriesProvider>
      </PageGate>
    </PageBody>
  )
}
