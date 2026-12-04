/*
 * Badge categories from GET /v1/badges/categories (public, static): rank order and two colours each. `color` is for
 * the light theme, `color_dark` for the dark one, picked by the theme actually shown. The colour is a dot next to the
 * label, never the only signal.
 */
import * as React from "react"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useI18n } from "@/i18n/react"
import { call } from "@/lib/tower-browser"
import { useTheme } from "@/lib/theme"
import { optionLabel, useAsync } from "@/components/sources/kit"

export interface Category { category: string; color: string; color_dark: string; rank: number }
const Ctx = React.createContext<Category[]>([])

export function CategoriesProvider({ children }: { children: React.ReactNode }) {
  const list = useAsync(() => call<Category[]>("GET", "/v1/badges/categories"), [])
  const sorted = React.useMemo(() => [...(list.data ?? [])].sort((a, b) => a.rank - b.rank), [list.data])
  return <Ctx.Provider value={sorted}>{children}</Ctx.Provider>
}
export const useCategories = () => React.useContext(Ctx)

export function CategoryDot({ category }: { category: string | null }) {
  const cats = useCategories()
  const { resolvedTheme } = useTheme()
  const c = cats.find((x) => x.category === (category === "personality" ? "verified" : category))
  const color = c ? (resolvedTheme === "dark" ? c.color_dark : c.color) : undefined
  return <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-full bg-muted-foreground" style={color ? { backgroundColor: color } : undefined} />
}

export function CategoryLabel({ category }: { category: string | null }) {
  const { t, locale } = useI18n()
  if (!category) return <span className="text-muted-foreground">{t("sources.badges.noCategory")}</span>
  return (
    <span className="inline-flex items-center gap-2">
      <CategoryDot category={category} />
      <span>{optionLabel(t, locale, "badges.categories", category === "personality" ? "verified" : category)}</span>
    </span>
  )
}

export function CategorySelect({ id, value, onChange, invalid }: { id?: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const { t } = useI18n()
  const cats = useCategories()
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}><SelectValue placeholder={t("sources.badges.categoryPlaceholder")} /></SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {cats.map((c) => <SelectItem key={c.category} value={c.category}><CategoryLabel category={c.category} /></SelectItem>)}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
