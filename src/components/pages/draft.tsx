/*
 * One draft (GET /v1/drafts/{id}): what the pipeline concluded and why, and the review panel (POST /{id}/review).
 * Objection, critic, checks and flags have no fixed schema in the API reference: they are shown generically.
 */
import * as React from "react"
import { toast } from "sonner"
import { ArrowUpRightIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { AccessGate, BusyButton, ExtLink, ListSkeleton, LoadError, Section, Sections, Term, useAction, useLoad } from "@/components/cases/staff/shared"
import { VERACITIES } from "@/components/cases/staff/verdict-form"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { languageName, valueLabel } from "@/lib/format"
import { call } from "@/lib/tower-browser"

interface Citation { label: string | null; quote: string; valid: boolean; lang: string | null; translation_fr: string | null; source: { url: string; publisher: string | null; title: string | null; tier: string } | null }
interface Draft {
  draft_id: string; seq: number; version: number; status: string; level: string; depth: string | null; veracity: string; context_need: string; context_types: string[]
  confidence: number | null; confidence_band: string | null; claim: { text_original?: string | null; lang?: string | null; text_fr?: string | null }
  content: { platform: string; external_id: string; url: string | null; lang: string } | null
  case: { id: string; short_id?: string | null; status: string; discord_thread_id?: string | null } | null
  notes: Record<string, { text: string; fact_sheet: string | null; origin: string }>
  links: string[]; rationale: { assertion: string; citations: Citation[] }[]; not_in_sources: string[]; review_points: string[]
  objection: Record<string, unknown> | null; critic: Record<string, unknown> | null; checks: Record<string, unknown>; flags: Record<string, unknown>
  sources: { url: string; publisher: string | null; title: string | null; tier: string }[]; drafted_at: string | null; notified_at: string | null
  group?: { id: string; level: string; members: number } | null; other_posts?: { platform: string; external_id: string; url: string | null; posted_at: string | null }[]
  reusable_verdict?: { id: string; veracity: string; group_id: string } | null
  reference_fact?: { indicator: string; label: string; value: string | null; unit: string; period_start: string; period_end: string; territory: string; status: string } | null
  band?: { band: string; side: string; label: string } | null; outdated?: boolean; external_factchecks?: Record<string, string>[]
}

export function DraftPage({ locale, sidebarOpen, id }: PageProps & { id: string }) {
  return (
    <AppShell locale={locale} sidebarOpen={sidebarOpen} active="drafts" breadcrumb={[{ key: "nav.drafts", href: "/brouillons" }, { label: id.slice(0, 8) }]}>
      <PageBody wide>
        <AccessGate permission="cases:read"><DraftView id={id} /></AccessGate>
      </PageBody>
    </AppShell>
  )
}

const DECIDED = ["validated", "rejected", "superseded", "published"]

const TABS = ["note", "rationale", "controls", "group"] as const
type DraftTab = (typeof TABS)[number]
const tabFromHash = (): DraftTab => { const h = location.hash.slice(1) as DraftTab; return TABS.includes(h) ? h : "note" }

function DraftView({ id }: { id: string }) {
  const { t, f, locale } = useI18n()
  const load = useLoad(() => call<Draft>("GET", `/v1/drafts/${id}`), [id])
  const [tab, setTab] = React.useState<DraftTab>("note")
  React.useEffect(() => { setTab(tabFromHash()); const on = () => setTab(tabFromHash()); window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on) }, [])
  const d = load.data
  if (!d) return load.error ? <LoadError error={load.error} onRetry={load.reload} /> : <ListSkeleton rows={8} />
  const claim = d.claim.text_fr ?? d.claim.text_original ?? ""
  const failing = Object.values({ ...d.checks }).filter((v) => v === false).length
  const hasGroup = !!(d.group || d.reusable_verdict || d.reference_fact || d.band || d.external_factchecks?.length)
  const changeTab = (v: string) => { setTab(v as DraftTab); history.replaceState(null, "", `#${v}`) }
  return (
    <>
      <PageHeader title={claim || t("staff.draft.untitled")} description={t("staff.draft.description", { level: d.level, version: d.version })}
        actions={d.case?.short_id ? <Button variant="outline" size="sm" asChild><a href={`/fact-checks/${d.case.short_id}`}>{t("staff.draft.openCase")}<ArrowUpRightIcon data-icon="inline-end" /></a></Button> : undefined} />
      {load.error ? <LoadError error={load.error} onRetry={load.reload} /> : null}
      {d.outdated && <Alert><AlertTitle>{t("staff.draft.outdatedTitle")}</AlertTitle><AlertDescription>{t("staff.draft.outdatedDescription")}</AlertDescription></Alert>}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <section className="flex flex-col gap-5" aria-label={t("staff.draft.overview")}>
            <div className="flex flex-wrap items-center gap-2">
              <VerdictBadge veracity={d.veracity} />
              <Badge variant="outline">{valueLabel(t, locale, "contextNeed", d.context_need)}</Badge>
              {d.context_types.map((c) => <Badge key={c} variant="secondary">{valueLabel(t, locale, "contextTypes", c)}</Badge>)}
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              {d.claim.text_original && <Term label={t("staff.draft.original", { lang: languageName(locale, d.claim.lang) })}>{d.claim.text_original}</Term>}
              {d.claim.text_fr && d.claim.text_fr !== d.claim.text_original && <Term label={t("staff.draft.french")}>{d.claim.text_fr}</Term>}
              {d.content && <Term label={t("staff.draft.post")}>{d.content.url ? <ExtLink url={d.content.url} /> : `${valueLabel(t, locale, "platforms", d.content.platform)} ${d.content.external_id}`}</Term>}
              {d.case && <Term label={t("staff.draft.case")}>{d.case.short_id ?? d.case.id} {valueLabel(t, locale, "caseStatus", d.case.status)}</Term>}
              <Term label={t("staff.draft.confidence")}>{d.confidence_band ? t(`staff.draft.bands.${d.confidence_band}`) : t("common.none")}{d.confidence !== null && <span className="ms-2 text-muted-foreground tabular-nums">{new Intl.NumberFormat(locale, { style: d.confidence <= 1 ? "percent" : "decimal", maximumFractionDigits: 1 }).format(d.confidence)}</span>}</Term>
              <Term label={t("staff.draft.level")}>{d.level}{d.depth ? `, ${d.depth}` : ""}</Term>
            </dl>
          </section>

          <Tabs value={tab} onValueChange={changeTab} className="gap-5">
            <TabsList className="h-auto w-full justify-start overflow-x-auto sm:w-fit">
              <TabsTrigger value="note" className="flex-none px-3">{t("staff.draft.tabs.note")}</TabsTrigger>
              <TabsTrigger value="rationale" className="flex-none px-3">{t("staff.draft.tabs.rationale")}<Badge variant="secondary" className="tabular-nums">{d.rationale.length}</Badge></TabsTrigger>
              <TabsTrigger value="controls" className="flex-none px-3">{t("staff.draft.tabs.controls")}{failing > 0 && <Badge variant="destructive" className="tabular-nums">{failing}</Badge>}</TabsTrigger>
              {hasGroup && <TabsTrigger value="group" className="flex-none px-3">{t("staff.draft.tabs.group")}</TabsTrigger>}
            </TabsList>

            <TabsContent value="note">
              <Sections>
                <Section title={t("staff.draft.notes")} description={t("staff.draft.notesHelp")}>
                  <div className="flex flex-col gap-4">
                    {Object.entries(d.notes).map(([lang, n]) => (
                      <div key={lang} className="flex flex-col gap-2 rounded-lg border p-4">
                        <div className="flex items-center gap-2"><span className="text-sm font-medium">{languageName(locale, lang)}</span><Badge variant="outline">{hasKey(locale, `staff.draft.origins.${n.origin}`) ? t(`staff.draft.origins.${n.origin}`) : n.origin}</Badge></div>
                        <p className="text-sm text-pretty whitespace-pre-line">{n.text}</p>
                        {n.fact_sheet && (
                          <Collapsible>
                            <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-ms-2">{t("staff.draft.factSheet")}</Button></CollapsibleTrigger>
                            <CollapsibleContent><p className="pt-2 text-sm text-pretty whitespace-pre-line text-muted-foreground">{n.fact_sheet}</p></CollapsibleContent>
                          </Collapsible>
                        )}
                      </div>
                    ))}
                    {!Object.keys(d.notes).length && <p className="text-sm text-muted-foreground">{t("common.none")}</p>}
                  </div>
                </Section>
              </Sections>
            </TabsContent>

            <TabsContent value="rationale">
              <Sections>
                <Section title={t("staff.draft.rationale")} description={t("staff.draft.rationaleHelp")}>
                  {d.rationale.length ? (
                    <ol className="flex flex-col gap-5">
                      {d.rationale.map((r, i) => (
                        <li key={i} className="flex flex-col gap-2">
                          <p className="text-sm font-medium text-pretty">{r.assertion}</p>
                          {r.citations.map((c, j) => (
                            <figure key={j} className="flex flex-col gap-1 border-s-2 ps-3">
                              <blockquote className="text-sm text-pretty">{c.quote}</blockquote>
                              {c.translation_fr && c.lang !== "fr" && <p className="text-sm text-pretty text-muted-foreground">{c.translation_fr}</p>}
                              <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {c.source && <ExtLink url={c.source.url} className="inline-flex max-w-64 items-center gap-1 text-xs text-primary underline-offset-4 hover:underline" />}
                                {c.source && <Badge variant="outline">{t("staff.draft.tier", { tier: c.source.tier })}</Badge>}
                                {c.label && <span>{c.label}</span>}
                                {!c.valid && <Badge variant="destructive">{t("staff.draft.citationInvalid")}</Badge>}
                              </figcaption>
                            </figure>
                          ))}
                        </li>
                      ))}
                    </ol>
                  ) : <p className="text-sm text-muted-foreground">{t("common.none")}</p>}
                </Section>
                <Section title={t("staff.draft.notInSources")} description={t("staff.draft.notInSourcesHelp")}><Bullets items={d.not_in_sources} /></Section>
                {d.sources.length > 0 && (
                  <Section title={t("staff.draft.sources")}>
                    <ul className="flex flex-col gap-2">
                      {d.sources.map((s) => (
                        <li key={s.url} className="flex flex-wrap items-center gap-2 text-sm">
                          <Badge variant="outline">{t("staff.draft.tier", { tier: s.tier })}</Badge>
                          <ExtLink url={s.url} className="inline-flex max-w-72 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline" />
                          {(s.publisher || s.title) && <span className="text-muted-foreground">{[s.publisher, s.title].filter(Boolean).join(", ")}</span>}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
              </Sections>
            </TabsContent>

            <TabsContent value="controls">
              <Sections>
                <Section title={t("staff.draft.reviewPoints")} description={t("staff.draft.reviewPointsHelp")}><Bullets items={d.review_points} /></Section>
                {d.objection && <Section title={t("staff.draft.objection")} description={t("staff.draft.objectionHelp")}><Generic value={d.objection} /></Section>}
                {d.critic && <Section title={t("staff.draft.critic")} description={t("staff.draft.criticHelp")}><Generic value={d.critic} /></Section>}
                <Section title={t("staff.draft.controls")} description={t("staff.draft.controlsHelp")}><Generic value={{ ...d.checks, ...d.flags }} /></Section>
              </Sections>
            </TabsContent>

            {hasGroup && (
              <TabsContent value="group">
                <Sections>
                  <Section title={t("staff.draft.group")} description={t("staff.draft.groupHelp")}>
                    <dl className="flex flex-col gap-4">
                      {d.group && <Term label={t("staff.draft.groupLabel")}>{t("staff.draft.groupValue", { level: d.group.level, count: d.group.members })}</Term>}
                      {d.reusable_verdict && <Term label={t("staff.draft.reusable")}><VerdictBadge veracity={d.reusable_verdict.veracity} /></Term>}
                      {d.reference_fact && <Term label={t("staff.draft.referenceFact")}>{d.reference_fact.label}{" "}<span className="tabular-nums">{d.reference_fact.value} {d.reference_fact.unit}</span>{" "}<span className="text-muted-foreground">{d.reference_fact.territory}, {t("staff.facts.period", { from: f.date(d.reference_fact.period_start), to: f.date(d.reference_fact.period_end) })}</span></Term>}
                      {d.band && <Term label={t("staff.draft.band")}>{d.band.label}<span className="ms-2 text-muted-foreground">{d.band.band}</span></Term>}
                      {d.external_factchecks && d.external_factchecks.length > 0 && <Term label={t("staff.draft.external")}><Generic value={d.external_factchecks} /></Term>}
                    </dl>
                  </Section>
                </Sections>
              </TabsContent>
            )}
          </Tabs>
        </div>
        <ReviewPanel d={d} onChange={(next) => { load.setData(next); }} />
      </div>
    </>
  )
}

function Bullets({ items }: { items: string[] }) {
  const { t } = useI18n()
  return items.length ? <ul className="flex list-disc flex-col gap-1.5 ps-5 text-sm text-pretty">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="text-sm text-muted-foreground">{t("common.none")}</p>
}

/* Renders an object of unknown shape: booleans as badges, lists as bullets, nested objects as sub-lists. */
function Generic({ value }: { value: unknown }) {
  const { t, locale } = useI18n()
  const label = (k: string) => hasKey(locale, `staff.draft.fields.${k}`) ? t(`staff.draft.fields.${k}`) : k.replace(/_/g, " ")
  if (value === null || value === undefined || value === "") return <span className="text-muted-foreground">{t("common.none")}</span>
  if (typeof value === "boolean") return <Badge variant={value ? "secondary" : "outline"}>{value ? t("staff.draft.yes") : t("staff.draft.no")}</Badge>
  if (typeof value === "number") return <span className="tabular-nums">{new Intl.NumberFormat(locale).format(value)}</span>
  if (typeof value === "string") return <span className="text-pretty whitespace-pre-line">{value}</span>
  if (Array.isArray(value)) return value.length ? <ul className="flex list-disc flex-col gap-1 ps-5">{value.map((v, i) => <li key={i}><Generic value={v} /></li>)}</ul> : <span className="text-muted-foreground">{t("common.none")}</span>
  const entries = Object.entries(value as Record<string, unknown>)
  if (!entries.length) return <span className="text-muted-foreground">{t("common.none")}</span>
  return (
    <dl className="flex flex-col gap-3 text-sm">
      {entries.map(([k, v]) => <div key={k} className="flex flex-col gap-0.5"><dt className="text-xs font-medium text-muted-foreground">{label(k)}</dt><dd><Generic value={v} /></dd></div>)}
    </dl>
  )
}

const DECISIONS = ["accept", "edit", "reject"] as const

function ReviewPanel({ d, onChange }: { d: Draft; onChange: (d: Draft) => void }) {
  const { t, locale } = useI18n()
  const { can } = useSession()
  const { busy, run } = useAction()
  const [v, setV] = React.useState({ decision: "accept", veracity: d.veracity, note_text: "", note_lang: "fr", reason: "", validate_band: false })
  const [touched, setTouched] = React.useState(false)
  const decided = DECIDED.includes(d.status)
  const canDecide = can("cases:decide")
  const canReview = can("cases:review")
  if (!canDecide && !canReview) return <ReviewCard><p className="text-sm text-muted-foreground">{t("staff.review.readOnly")}</p></ReviewCard>
  const reject = v.decision === "reject"
  const bad = { reason: reject && !v.reason.trim(), note: v.decision === "edit" && !v.note_text.trim() }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (bad.reason || bad.note) return
    const body: Record<string, unknown> = { decision: v.decision, reason: v.reason.trim() || null, expected_version: d.version }
    if (v.decision === "edit") { body.veracity = v.veracity; body.note_text = v.note_text.trim(); body.note_lang = v.note_lang }
    if (v.decision !== "reject" && canDecide && d.band && v.validate_band) body.validate_band = true
    const r = await run(() => call<{ outcome: string; draft: Draft }>("POST", `/v1/drafts/${d.draft_id}/review`, body), {})
    if (!r) return
    toast.success(t(`staff.review.outcomes.${r.data.outcome}`))
    onChange(r.data.draft)
  }
  return (
    <ReviewCard>
      <form onSubmit={submit} className="contents" noValidate>
        <CardContent className="flex flex-col gap-6">
          <p className="text-sm text-pretty text-muted-foreground">{t(canDecide ? "staff.review.meaningDecide" : "staff.review.meaningReview")}</p>
          {decided ? <Alert><AlertTitle>{t("staff.review.decidedTitle")}</AlertTitle><AlertDescription>{t("staff.review.decidedDescription", { status: d.status })}</AlertDescription></Alert> : (
            <FieldGroup>
              <Field>
                <FieldLabel>{t("staff.review.decision")}</FieldLabel>
                <ToggleGroup type="single" variant="outline" spacing={0} value={v.decision} onValueChange={(x) => x && setV({ ...v, decision: x })} aria-label={t("staff.review.decision")} className="flex-wrap">
                  {DECISIONS.filter((x) => x !== "reject" || canDecide).map((x) => <ToggleGroupItem key={x} value={x}>{t(`staff.review.decisions.${x}`)}</ToggleGroupItem>)}
                </ToggleGroup>
                <FieldDescription>{t(`staff.review.decisionHelp.${v.decision}`)}</FieldDescription>
              </Field>
              {v.decision === "edit" && (
                <>
                  <Field>
                    <FieldLabel>{t("staff.review.veracity")}</FieldLabel>
                    <ToggleGroup type="single" variant="outline" spacing={0} value={v.veracity} onValueChange={(x) => x && setV({ ...v, veracity: x })} aria-label={t("staff.review.veracity")} className="flex-wrap">
                      {VERACITIES.map((x) => <ToggleGroupItem key={x} value={x}>{valueLabel(t, locale, "veracity", x)}</ToggleGroupItem>)}
                    </ToggleGroup>
                  </Field>
                  <Field data-invalid={(touched && bad.note) || undefined}>
                    <FieldLabel htmlFor="rv-note">{t("staff.review.note")}</FieldLabel>
                    <Textarea id="rv-note" rows={4} maxLength={2000} value={v.note_text} onChange={(e) => setV({ ...v, note_text: e.target.value })} aria-invalid={(touched && bad.note) || undefined} />
                    {touched && bad.note && <FieldError>{t("staff.common.required")}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel>{t("staff.verdict.noteLang")}</FieldLabel>
                    <ToggleGroup type="single" variant="outline" spacing={0} value={v.note_lang} onValueChange={(x) => x && setV({ ...v, note_lang: x })} aria-label={t("staff.verdict.noteLang")}>
                      <ToggleGroupItem value="fr">{t("staff.verdict.langFr")}</ToggleGroupItem>
                      <ToggleGroupItem value="en">{t("staff.verdict.langEn")}</ToggleGroupItem>
                    </ToggleGroup>
                  </Field>
                </>
              )}
              <Field data-invalid={(touched && bad.reason) || undefined}>
                <FieldLabel htmlFor="rv-reason">{t("staff.common.reason")}{!reject && <span className="font-normal text-muted-foreground">{t("common.optional")}</span>}</FieldLabel>
                <Textarea id="rv-reason" rows={3} maxLength={1000} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} aria-invalid={(touched && bad.reason) || undefined} />
                {touched && bad.reason && <FieldError>{t("staff.common.reasonRequired")}</FieldError>}
              </Field>
              {canDecide && d.band && !reject && (
                <Field orientation="horizontal">
                  <Checkbox id="rv-band" checked={v.validate_band} onCheckedChange={(on) => setV({ ...v, validate_band: on === true })} />
                  <div className="flex flex-col gap-1">
                    <FieldLabel htmlFor="rv-band">{t("staff.review.validateBand")}</FieldLabel>
                    <FieldDescription>{t("staff.review.validateBandHelp", { band: d.band.label })}</FieldDescription>
                  </div>
                </Field>
              )}
            </FieldGroup>
          )}
        </CardContent>
        {!decided && <CardFooter><BusyButton type="submit" busy={busy} variant={reject ? "destructive" : "default"}>{t(`staff.review.submit.${v.decision}`)}</BusyButton></CardFooter>}
      </form>
    </ReviewCard>
  )
}

function ReviewCard({ children }: { children: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <Card className="lg:sticky lg:top-6">
      <CardHeader><CardTitle>{t("staff.review.title")}</CardTitle><CardDescription>{t("staff.review.description")}</CardDescription></CardHeader>
      {children}
    </Card>
  )
}
