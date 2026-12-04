/*
 * "By country": the registers Tower keeps per country (jurisdiction sources, legal portals, election calendar).
 * Each is a table; a row opens a form. PUT upserts one row by its key (the key fields are locked when editing, so an
 * edit can never create a second row), with the row's `version` as optimistic lock.
 */
import * as React from "react"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { jurisdictionName } from "@/lib/format"
import { call, TowerError } from "@/lib/tower-browser"
import { CountryPicker } from "@/components/sources/country-picker"
import { ErrorAlert, SectionTitle, TableSkeleton, optionLabel, orNull, useAsync, useErrorText } from "@/components/sources/kit"
import { KNOWN_TIERS } from "@/components/sources/registry/model"
import { TierBadge } from "@/components/sources/registry/tier-badge"

type Row = Record<string, any> & { id: string; version: number }
type Kind = "text" | "tier" | "date" | "switch"
interface FieldDef { name: string; kind: Kind; max?: number; required?: boolean; key?: boolean; placeholder?: string }
interface Resource {
  id: "sources" | "legal-portals" | "elections"
  fields: FieldDef[]
  columns: { name: string; render?: (r: Row, ctx: Ctx) => React.ReactNode; hideBelow?: "sm" | "md" }[]
  /** Defaults of a new row. */
  initial: Record<string, unknown>
}
interface Ctx { t: (k: string) => string; locale: any; f: ReturnType<typeof useI18n>["f"] }

const dash = <span className="text-muted-foreground">–</span>
const flag = (v: boolean, t: Ctx["t"]) => <Badge variant={v ? "secondary" : "outline"}>{v ? t("sources.country.yes") : t("sources.country.no")}</Badge>
const host = (u: string) => { try { return new URL(u).host } catch { return u } }

const RESOURCES: Resource[] = [
  {
    id: "sources",
    fields: [
      { name: "source_type", kind: "text", max: 32, required: true, key: true },
      { name: "key", kind: "text", max: 100, required: true, key: true },
      { name: "name", kind: "text", max: 500, required: true },
      { name: "tier", kind: "tier", required: true },
      { name: "adapter", kind: "text", max: 64 },
      { name: "domain", kind: "text", max: 300 },
      { name: "notes", kind: "text", max: 500 },
      { name: "active", kind: "switch" },
    ],
    columns: [
      { name: "name" }, { name: "source_type", hideBelow: "md", render: (r, c) => optionLabel(c.t, c.locale, "country.sourceTypes", r.source_type) },
      { name: "tier", render: (r) => <TierBadge tier={r.tier} /> }, { name: "domain", hideBelow: "md", render: (r) => r.domain ?? dash },
      { name: "active", hideBelow: "sm", render: (r, c) => flag(r.active, c.t) },
    ],
    initial: { tier: "primary", active: true },
  },
  {
    id: "legal-portals",
    fields: [
      { name: "name", kind: "text", max: 500, required: true },
      { name: "url", kind: "text", max: 2000, required: true, key: true, placeholder: "https://" },
      { name: "access", kind: "text", max: 16, required: true },
      { name: "eli", kind: "switch" },
      { name: "adapter", kind: "text", max: 64 },
      { name: "notes", kind: "text", max: 500 },
      { name: "active", kind: "switch" },
    ],
    columns: [
      { name: "name" }, { name: "url", hideBelow: "sm", render: (r) => host(r.url) },
      { name: "access", hideBelow: "md", render: (r, c) => optionLabel(c.t, c.locale, "country.access", r.access) }, { name: "eli", hideBelow: "md", render: (r, c) => flag(r.eli, c.t) },
      { name: "active", hideBelow: "sm", render: (r, c) => flag(r.active, c.t) },
    ],
    initial: { eli: false, active: true },
  },
  {
    id: "elections",
    fields: [
      { name: "kind", kind: "text", max: 16, required: true, key: true },
      { name: "name", kind: "text", max: 500, required: true },
      { name: "first_round", kind: "date", required: true, key: true },
      { name: "second_round", kind: "date" },
      { name: "source_url", kind: "text", max: 2000, placeholder: "https://" },
      { name: "notes", kind: "text", max: 500 },
    ],
    columns: [
      { name: "name" }, { name: "kind", hideBelow: "md", render: (r, c) => optionLabel(c.t, c.locale, "country.electionKinds", r.kind) },
      { name: "first_round", render: (r, c) => c.f.date(r.first_round) }, { name: "second_round", hideBelow: "sm", render: (r, c) => (r.second_round ? c.f.date(r.second_round) : dash) },
    ],
    initial: {},
  },
]

export function CountriesTab() {
  const { t, locale } = useI18n()
  const [country, setCountry] = React.useState<string | null>(null)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:max-w-sm">
        <label htmlFor="country-pick" className="text-sm font-medium">{t("sources.country.pick")}</label>
        <CountryPicker id="country-pick" value={country} onChange={setCountry} placeholder={t("sources.country.pickPlaceholder")} />
      </div>
      {!country ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("sources.country.emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("sources.country.emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : RESOURCES.map((r) => <CountryResource key={`${country}-${r.id}`} resource={r} country={country} countryName={jurisdictionName(t, locale, country)} />)}
    </div>
  )
}

function CountryResource({ resource, country, countryName }: { resource: Resource; country: string; countryName: string }) {
  const { t, locale, f } = useI18n()
  const { can } = useSession()
  const canWrite = can("registry:write")
  const list = useAsync(() => call<Row[]>("GET", `/v1/countries/${encodeURIComponent(country)}/${resource.id}`), [country, resource.id])
  const [editing, setEditing] = React.useState<{ row: Row | null } | null>(null)
  const ctx: Ctx = { t, locale, f }
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <SectionTitle>{t(`sources.country.${resource.id}.title`)}</SectionTitle>
          <p className="max-w-prose text-sm text-muted-foreground">{t(`sources.country.${resource.id}.description`)}</p>
        </div>
        {canWrite && <Button variant="outline" size="sm" onClick={() => setEditing({ row: null })}><PlusIcon data-icon="inline-start" />{t(`sources.country.${resource.id}.add`)}</Button>}
      </div>
      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton rows={3} />
        : list.data.length === 0 ? (
          <Empty className="border border-dashed p-6">
            <EmptyHeader>
              <EmptyTitle>{t(`sources.country.${resource.id}.emptyTitle`, { country: countryName })}</EmptyTitle>
              <EmptyDescription>{t(`sources.country.${resource.id}.emptyDescription`)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  {resource.columns.map((c) => <TableHead key={c.name} className={c.hideBelow ? `hidden ${c.hideBelow}:table-cell` : undefined}>{t(`sources.country.${resource.id}.fields.${c.name}`)}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((row) => (
                  <TableRow key={row.id} className={canWrite ? "cursor-pointer" : undefined} onClick={canWrite ? () => setEditing({ row }) : undefined}>
                    {resource.columns.map((c, i) => (
                      <TableCell key={c.name} className={`h-11 max-w-64 truncate ${c.hideBelow ? `hidden ${c.hideBelow}:table-cell` : ""}`}>
                        {i === 0 && canWrite
                          ? <button type="button" className="max-w-full truncate text-start font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={(e) => { e.stopPropagation(); setEditing({ row }) }}>{row[c.name]}</button>
                          : c.render ? c.render(row, ctx) : (row[c.name] ?? dash)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      {canWrite && (
        <RowDialog resource={resource} country={country} countryName={countryName} editing={editing} onClose={() => setEditing(null)} onSaved={() => list.reload()} />
      )}
    </section>
  )
}

function RowDialog({ resource, country, countryName, editing, onClose, onSaved }: {
  resource: Resource; country: string; countryName: string; editing: { row: Row | null } | null; onClose: () => void; onSaved: () => void
}) {
  const { t, locale } = useI18n()
  const text = useErrorText()
  const [values, setValues] = React.useState<Record<string, any>>({})
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [touched, setTouched] = React.useState(false)
  const uid = React.useId()
  const row = editing?.row ?? null
  React.useEffect(() => {
    if (!editing) return
    setValues(row ? { ...row } : { ...resource.initial })
    setError(null); setTouched(false)
  }, [editing])
  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }))
  const missing = (d: FieldDef) => d.required && d.kind !== "switch" && !String(values[d.name] ?? "").trim()
  const tiers = [...new Set([...KNOWN_TIERS, ...(row ? [row.tier] : [])])]

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (resource.fields.some(missing)) return
    const body: Record<string, unknown> = {}
    for (const d of resource.fields) {
      const v = values[d.name]
      body[d.name] = d.kind === "switch" ? !!v : d.kind === "tier" ? v : d.required ? String(v).trim() : orNull(String(v ?? ""))
    }
    if (row) body.version = row.version
    setBusy(true); setError(null)
    try {
      await call("PUT", `/v1/countries/${encodeURIComponent(country)}/${resource.id}`, body)
      toast.success(t(`sources.country.${resource.id}.saved`))
      onSaved(); onClose()
    } catch (err) {
      setError(err instanceof TowerError && err.code === "TWR-ATL-014" ? t("sources.errors.TWR-ATL-014") : text(err))
    } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!editing} onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t(row ? `sources.country.${resource.id}.editTitle` : `sources.country.${resource.id}.add`)}</DialogTitle>
            <DialogDescription>{t("sources.country.formDescription", { country: countryName })}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {resource.fields.map((d) => {
              const id = `${uid}-${d.name}`
              const locked = !!row && d.key
              if (d.kind === "switch") {
                return (
                  <Field key={d.name} orientation="horizontal">
                    <Switch id={id} checked={!!values[d.name]} onCheckedChange={(v) => set(d.name, v)} />
                    <FieldLabel htmlFor={id}>{t(`sources.country.${resource.id}.fields.${d.name}`)}</FieldLabel>
                  </Field>
                )
              }
              const invalid = touched && missing(d)
              return (
                <Field key={d.name} data-invalid={invalid || undefined} data-disabled={locked || undefined}>
                  <FieldLabel htmlFor={id}>{t(`sources.country.${resource.id}.fields.${d.name}`)}</FieldLabel>
                  {d.kind === "tier" ? (
                    <Select value={values[d.name] ?? ""} onValueChange={(v) => set(d.name, v)}>
                      <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectGroup>{tiers.map((x) => <SelectItem key={x} value={x}>{optionLabel(t, locale, "registry.tiers", x)}</SelectItem>)}</SelectGroup></SelectContent>
                    </Select>
                  ) : (
                    <Input id={id} type={d.kind === "date" ? "date" : "text"} value={values[d.name] ?? ""} onChange={(e) => set(d.name, e.target.value)}
                      maxLength={d.max} placeholder={d.placeholder} disabled={locked} aria-invalid={invalid || undefined} autoComplete="off" />
                  )}
                  {locked && <FieldDescription>{t("sources.country.keyLocked")}</FieldDescription>}
                </Field>
              )
            })}
            {error && <Field data-invalid><FieldError>{error}</FieldError></Field>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner data-icon="inline-start" />}{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
