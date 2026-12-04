import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { Field, FieldDescription, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useT } from "@/i18n/react"
import { isTheme, useTheme } from "@/lib/theme"

/* Light, dark, or the computer's setting (default). Stored in this browser. */
export function AppearanceSettings() {
  const t = useT()
  const { theme, setTheme } = useTheme()
  return (
    <FieldSet>
      <FieldLegend>{t("settings.appearance.title")}</FieldLegend>
      <FieldDescription>{t("settings.appearance.description")}</FieldDescription>
      <Field>
        <FieldLabel className="sr-only">{t("settings.appearance.title")}</FieldLabel>
        <ToggleGroup type="single" variant="outline" value={theme} onValueChange={(v) => isTheme(v) && setTheme(v)} className="w-full sm:w-fit">
          <ToggleGroupItem value="system" className="flex-1 sm:flex-none"><MonitorIcon />{t("settings.appearance.system")}</ToggleGroupItem>
          <ToggleGroupItem value="light" className="flex-1 sm:flex-none"><SunIcon />{t("settings.appearance.light")}</ToggleGroupItem>
          <ToggleGroupItem value="dark" className="flex-1 sm:flex-none"><MoonIcon />{t("settings.appearance.dark")}</ToggleGroupItem>
        </ToggleGroup>
      </Field>
    </FieldSet>
  )
}
