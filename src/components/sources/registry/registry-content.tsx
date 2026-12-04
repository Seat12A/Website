import { InfoIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageBody, PageHeader } from "@/components/app/AppShell"
import { useI18n } from "@/i18n/react"
import { PageGate } from "@/components/sources/kit"
import { CountriesTab } from "@/components/sources/registry/countries-tab"
import { RegistryTab } from "@/components/sources/registry/registry-tab"

export function RegistryContent() {
  const { t } = useI18n()
  return (
    <PageBody wide>
      <PageHeader title={t("sources.registry.title")} description={t("sources.registry.description")} />
      <PageGate permission="registry:read">
        <Alert>
          <InfoIcon />
          <AlertDescription>{t("sources.registry.rule")}</AlertDescription>
        </Alert>
        <Tabs defaultValue="sources" className="gap-6">
          <TabsList>
            <TabsTrigger value="sources">{t("sources.registry.tabSources")}</TabsTrigger>
            <TabsTrigger value="countries">{t("sources.registry.tabCountries")}</TabsTrigger>
          </TabsList>
          <TabsContent value="sources"><RegistryTab /></TabsContent>
          <TabsContent value="countries"><CountriesTab /></TabsContent>
        </Tabs>
      </PageGate>
    </PageBody>
  )
}
