/* One registry entry in a side panel: every field, its history, and the team's actions (edit, deactivate, seed control). */
import * as React from "react"
import { ArrowUpRightIcon, PencilIcon, PowerOffIcon, SproutIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/react"
import { jurisdictionName } from "@/lib/format"
import { call } from "@/lib/tower-browser"
import { ErrorAlert, Fact, Facts, ReasonDialog, SectionTitle, SheetBody, optionLabel, useAsync, useErrorText, wikidataUrl } from "@/components/sources/kit"
import { EntryFormDialog } from "@/components/sources/registry/entry-form"
import { TierBadge } from "@/components/sources/registry/tier-badge"
import type { RegistryEntry, RegistryVersion } from "@/components/sources/registry/model"

function QidLink({ qid }: { qid: string }) {
  return (
    <a href={wikidataUrl(qid)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">
      {qid}<ArrowUpRightIcon className="size-3" aria-hidden="true" />
    </a>
  )
}

export function EntrySheet({ entry, onClose, canWrite, extraTiers, onChange }: {
  entry: RegistryEntry | null
  onClose: () => void
  canWrite: boolean
  extraTiers: string[]
  onChange: (entry: RegistryEntry) => void
}) {
  const { t, f, locale } = useI18n()
  const text = useErrorText()
  const [editing, setEditing] = React.useState(false)
  const [deactivating, setDeactivating] = React.useState(false)
  const [seeding, setSeeding] = React.useState(false)
  /* Keep the last entry while the sheet animates closed. */
  const last = React.useRef<RegistryEntry | null>(null)
  if (entry) last.current = entry
  const e = entry ?? last.current

  const history = useAsync(() => call<RegistryVersion[]>("GET", `/v1/registry/${e!.id}/history`), [e?.id, e?.version], !!entry)

  async function seed() {
    if (!e) return
    setSeeding(true)
    try { await call("POST", `/v1/registry/${e.id}/seed-control`); toast.success(t("sources.registry.toast.seeded")) }
    catch (err) { toast.error(text(err)) } finally { setSeeding(false) }
  }

  return (
    <>
      <Sheet open={!!entry} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="w-full sm:max-w-lg">
          {e && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-8 text-lg break-all">{e.domain}</SheetTitle>
                <SheetDescription>{e.publisher}</SheetDescription>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <TierBadge tier={e.tier} />
                  <Badge variant={e.active ? "secondary" : "outline"}>{e.active ? t("sources.registry.active") : t("sources.registry.inactive")}</Badge>
                  {e.statutory_independence && <Badge variant="outline">{t("sources.registry.independent")}</Badge>}
                </div>
              </SheetHeader>
              <SheetBody>
                <Facts>
                  <Fact label={t("sources.registry.fields.kind")}>{optionLabel(t, locale, "registry.kinds", e.kind)}</Fact>
                  <Fact label={t("sources.registry.fields.country")}>{e.country ? jurisdictionName(t, locale, e.country) : t("sources.registry.noCountry")}</Fact>
                  <Fact label={t("sources.registry.fields.qid")}>{e.qid ? <QidLink qid={e.qid} /> : t("common.none")}</Fact>
                  <Fact label={t("sources.registry.fields.aliases")}>
                    {e.aliases.length ? <span className="flex flex-wrap gap-1.5">{e.aliases.map((a) => <Badge key={a} variant="outline">{a}</Badge>)}</span> : t("common.none")}
                  </Fact>
                  <Fact label={t("sources.registry.fields.reason")}>{e.reason ?? t("common.none")}</Fact>
                  <Fact label={t("sources.registry.fields.origin")}>{optionLabel(t, locale, "registry.origins", e.origin)}</Fact>
                  <Fact label={t("sources.registry.fields.version")}><span className="tabular-nums">{e.version}</span></Fact>
                  {e.updated_at && <Fact label={t("sources.registry.fields.updated")}>{f.dateTime(e.updated_at)}{e.updated_by ? ` ${t("sources.registry.by", { name: e.updated_by })}` : ""}</Fact>}
                  {e.reviewed_at && <Fact label={t("sources.registry.fields.reviewed")}>{f.date(e.reviewed_at)}</Fact>}
                </Facts>

                <Separator />
                <section className="flex flex-col gap-3">
                  <SectionTitle>{t("sources.registry.control")}</SectionTitle>
                  {e.controlled_by || e.controlled_by_qid ? (
                    <Facts>
                      <Fact label={t("sources.registry.fields.controlledBy")}>{e.controlled_by ?? t("common.unknown")}</Fact>
                      {e.controlled_by_qid && <Fact label={t("sources.registry.fields.controlledByQid")}><QidLink qid={e.controlled_by_qid} /></Fact>}
                      {e.controlled_by_aliases.length > 0 && (
                        <Fact label={t("sources.registry.fields.controlledByAliases")}>{e.controlled_by_aliases.join(", ")}</Fact>
                      )}
                      <Fact label={t("sources.registry.fields.controlOrigin")}>{optionLabel(t, locale, "registry.controlOrigins", e.control_origin) || t("common.unknown")}</Fact>
                    </Facts>
                  ) : <p className="text-sm text-muted-foreground">{t("sources.registry.noControl")}</p>}
                </section>

                <Separator />
                <section className="flex flex-col gap-3">
                  <SectionTitle>{t("sources.registry.independence")}</SectionTitle>
                  {e.statutory_independence ? (
                    <Facts>
                      <Fact label={t("sources.registry.fields.statutoryIndependence")}>{t("sources.registry.yes")}</Fact>
                      <Fact label={t("sources.registry.fields.independenceBasis")}>{optionLabel(t, locale, "registry.bases", e.independence_basis) || t("common.unknown")}</Fact>
                    </Facts>
                  ) : <p className="text-sm text-muted-foreground">{t("sources.registry.notIndependent")}</p>}
                </section>

                <Separator />
                <section className="flex flex-col gap-3">
                  <SectionTitle>{t("sources.registry.history")}</SectionTitle>
                  {history.error ? <ErrorAlert error={history.error} onRetry={history.reload} />
                    : !history.data ? <div className="flex flex-col gap-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
                    : history.data.length === 0 ? <p className="text-sm text-muted-foreground">{t("sources.registry.noHistory")}</p>
                    : (
                      <ol className="flex flex-col">
                        {[...history.data].sort((a, b) => b.version - a.version).map((v, i) => (
                          <li key={v.version} className="flex flex-col gap-1">
                            {i > 0 && <Separator className="my-3" />}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                              <Badge variant="outline" className="tabular-nums">{t("sources.registry.versionShort", { version: v.version })}</Badge>
                              <span className="font-medium">{optionLabel(t, locale, "registry.changes", v.change)}</span>
                              <time className="text-muted-foreground" dateTime={v.created_at} title={f.dateTime(v.created_at)}>{f.relative(v.created_at)}</time>
                            </div>
                            {v.reason && <p className="text-sm">{v.reason}</p>}
                            <p className="text-xs text-muted-foreground">{t("sources.registry.by", { name: v.changed_by })}</p>
                          </li>
                        ))}
                      </ol>
                    )}
                </section>
              </SheetBody>
              {canWrite && (
                <SheetFooter className="border-t sm:flex-row sm:flex-wrap">
                  <Button onClick={() => setEditing(true)}><PencilIcon data-icon="inline-start" />{t("common.edit")}</Button>
                  <Button variant="outline" onClick={seed} disabled={seeding}>
                    {seeding ? <Spinner data-icon="inline-start" /> : <SproutIcon data-icon="inline-start" />}{t("sources.registry.seedControl")}
                  </Button>
                  {e.active && (
                    <Button variant="outline" className="sm:ml-auto" onClick={() => setDeactivating(true)}>
                      <PowerOffIcon data-icon="inline-start" />{t("sources.registry.deactivate")}
                    </Button>
                  )}
                </SheetFooter>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
      {e && canWrite && (
        <>
          <EntryFormDialog open={editing} onOpenChange={setEditing} entry={e} extraTiers={extraTiers} onSaved={(saved) => onChange(saved)} />
          <ReasonDialog
            open={deactivating}
            onOpenChange={setDeactivating}
            destructive
            title={t("sources.registry.deactivateTitle", { domain: e.domain })}
            description={t("sources.registry.deactivateDescription")}
            confirm={t("sources.registry.deactivate")}
            onSubmit={async (reason) => {
              const saved = await call<RegistryEntry>("POST", `/v1/registry/${e.id}/deactivate`, { version: e.version, reason })
              toast.success(t("sources.registry.toast.deactivated", { domain: saved.domain }))
              onChange(saved)
            }}
          />
        </>
      )}
    </>
  )
}
