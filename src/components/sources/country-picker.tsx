/* A country chosen from a searchable list (Popover + Command). Empty value = no country / all countries. */
import * as React from "react"
import { ChevronsUpDownIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useI18n } from "@/i18n/react"
import { jurisdictionName } from "@/lib/format"
import { COUNTRY_CODES, PSEUDO_REGIONS } from "@/components/sources/countries"

export function CountryPicker({ value, onChange, placeholder, noneLabel, id, className, variant = "outline", size = "default" }: {
  value: string | null
  onChange: (code: string | null) => void
  placeholder: string
  /** Label of the "no country" row; omit to hide it. */
  noneLabel?: string
  id?: string
  className?: string
  variant?: "outline" | "ghost"
  size?: "default" | "sm"
}) {
  const { t, locale } = useI18n()
  const [open, setOpen] = React.useState(false)
  const options = React.useMemo(() => {
    const all = [...PSEUDO_REGIONS, ...COUNTRY_CODES].map((code) => ({ code, name: jurisdictionName(t, locale, code) }))
    return all.sort((a, b) => a.name.localeCompare(b.name, locale))
  }, [t, locale])
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} variant={variant} size={size} role="combobox" aria-expanded={open} className={className ?? "w-full justify-between font-normal"}>
          <span className="truncate">{value ? jurisdictionName(t, locale, value) : placeholder}</span>
          <ChevronsUpDownIcon data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder={t("sources.shared.countrySearch")} />
          <CommandList>
            <CommandEmpty>{t("sources.shared.countryNone")}</CommandEmpty>
            <CommandGroup>
              {noneLabel && (
                <CommandItem value="__none" data-checked={!value} onSelect={() => { onChange(null); setOpen(false) }}>
                  {noneLabel}
                </CommandItem>
              )}
              {options.map((o) => (
                <CommandItem key={o.code} value={`${o.name} ${o.code}`} data-checked={value === o.code} onSelect={() => { onChange(o.code); setOpen(false) }}>
                  <span className="truncate">{o.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{o.code}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
