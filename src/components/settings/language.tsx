import { Field, FieldDescription, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useI18n } from "@/i18n/react"
import { LOCALES, LOCALE_NAMES, isLocale } from "@/i18n/config"

/* The interface language. Automatic (the browser's languages) until chosen here; stored in this browser. */
export function LanguageSettings() {
  const { t, locale, setLocale } = useI18n()
  return (
    <FieldSet>
      <FieldLegend>{t("settings.language.title")}</FieldLegend>
      <FieldDescription>{t("settings.language.description")}</FieldDescription>
      <RadioGroup value={locale} onValueChange={(v) => isLocale(v) && v !== locale && setLocale(v)}>
        {LOCALES.map((l) => (
          <Field key={l} orientation="horizontal">
            <RadioGroupItem value={l} id={`lang-${l}`} />
            <FieldLabel htmlFor={`lang-${l}`} className="font-normal" lang={l}>{LOCALE_NAMES[l]}</FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}
