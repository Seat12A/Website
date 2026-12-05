/* Reports of a wrong badge or affiliation (nothing is stored about the reporter): resolve or dismiss, with a note. */
import * as React from "react"
import { BadgeCheckIcon, CheckIcon, FlagIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"
import { ErrorAlert, Fact, Facts, PAGE_SIZE, Pager, ReasonDialog, SheetBody, TableSkeleton, optionLabel, orNull, useAsync } from "@/components/sources/kit"
import { Account, StatusBadge } from "@/components/sources/badges/shared"
import { badgeReport, type AccountRef, type BadgeReport } from "@/components/sources/badges/model"

type Status = "open" | "resolved" | "dismissed"

export function ReportsTab({ onOpenBadge, onCount }: { onOpenBadge: (a: AccountRef) => void; onCount?: (n: number) => void }) {
  const { t, f, locale } = useI18n()
  const { can } = useSession()
  const canManage = can("badges:manage")
  const [status, setStatus] = React.useState<Status>("open")
  const [page, setPage] = React.useState(0)
  const [selected, setSelected] = React.useState<BadgeReport | null>(null)
  const [deciding, setDeciding] = React.useState<"resolved" | "dismissed" | null>(null)
  React.useEffect(() => setPage(0), [status])
  const list = useAsync(async () => (await call<any[]>("GET", "/v1/badges/reports" + qs({ status, limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE }))).map(badgeReport), [status, page])
  const rows = list.data?.slice(0, PAGE_SIZE) ?? []
  React.useEffect(() => { if (status === "open" && page === 0 && list.data && list.data.length <= PAGE_SIZE) onCount?.(list.data.length) }, [list.data])
  const last = React.useRef<BadgeReport | null>(null)
  if (selected) last.current = selected
  const r = selected ?? last.current

  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup type="single" variant="outline" value={status} onValueChange={(v) => v && setStatus(v as Status)} aria-label={t("sources.badges.fields.status")}>
        {(["open", "resolved", "dismissed"] as const).map((s) => <ToggleGroupItem key={s} value={s}>{t(`sources.badges.reportStatus.${s}`)}</ToggleGroupItem>)}
      </ToggleGroup>
      {list.error && !list.data ? <ErrorAlert error={list.error} onRetry={list.reload} />
        : !list.data ? <TableSkeleton />
        : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><FlagIcon /></EmptyMedia>
              <EmptyTitle>{t(`sources.badges.reportsEmpty.${status}.title`)}</EmptyTitle>
              <EmptyDescription>{t(`sources.badges.reportsEmpty.${status}.description`)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sources.badges.fields.account")}</TableHead>
                    <TableHead>{t("sources.badges.fields.reason")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("sources.badges.fields.comment")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("sources.badges.fields.received")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((x) => (
                    <TableRow key={x.public_id} className="cursor-pointer" onClick={() => setSelected(x)}>
                      <TableCell className="h-11 max-w-56">
                        <button type="button" className="block max-w-full text-start underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={(e) => { e.stopPropagation(); setSelected(x) }}><Account a={x.account} /></button>
                      </TableCell>
                      <TableCell><Badge variant="outline">{optionLabel(t, locale, "badges.reportReasons", x.reason)}</Badge></TableCell>
                      <TableCell className="hidden max-w-72 truncate text-muted-foreground md:table-cell">{x.comment}</TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell"><time dateTime={x.created_at ?? undefined} title={f.dateTime(x.created_at)}>{f.relative(x.created_at)}</time></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager page={page} hasNext={(list.data?.length ?? 0) > PAGE_SIZE} onPage={setPage} busy={list.loading} />
          </div>
        )}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-lg">
          {r && (
            <>
              <SheetHeader>
                <SheetTitle className="pr-8 text-lg">{optionLabel(t, locale, "badges.reportReasons", r.reason)}</SheetTitle>
                <SheetDescription>{t("sources.badges.reportPrivacy")}</SheetDescription>
                <div className="flex flex-wrap items-center gap-2 pt-1"><StatusBadge status={r.status} group="reportStatus" /></div>
              </SheetHeader>
              <SheetBody>
                <Facts>
                  <Fact label={t("sources.badges.fields.account")}><Account a={r.account} /></Fact>
                  <Fact label={t("sources.badges.fields.received")}>{f.dateTime(r.created_at)}</Fact>
                  <Fact label={t("sources.badges.fields.comment")}>{r.comment ? <span className="whitespace-pre-wrap">{r.comment}</span> : t("sources.badges.noComment")}</Fact>
                  {r.status !== "open" && r.resolved_by && <Fact label={t("sources.badges.fields.decidedBy")}>{r.resolved_by}{r.resolved_at ? `, ${f.date(r.resolved_at)}` : ""}</Fact>}
                  {r.note && <Fact label={t("sources.badges.fields.note")}>{r.note}</Fact>}
                </Facts>
                {r.account && (
                  <Button variant="outline" className="w-fit" onClick={() => { setSelected(null); onOpenBadge(r.account!) }}>
                    <BadgeCheckIcon data-icon="inline-start" />{t("sources.badges.openBadge")}
                  </Button>
                )}
              </SheetBody>
              {canManage && r.status === "open" && (
                <SheetFooter className="border-t sm:flex-row">
                  <Button onClick={() => setDeciding("resolved")}><CheckIcon data-icon="inline-start" />{t("sources.badges.resolve")}</Button>
                  <Button variant="outline" onClick={() => setDeciding("dismissed")}><XIcon data-icon="inline-start" />{t("sources.badges.dismiss")}</Button>
                </SheetFooter>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
      {r && canManage && (
        <ReasonDialog open={!!deciding} onOpenChange={(o) => !o && setDeciding(null)} required={false}
          title={deciding === "dismissed" ? t("sources.badges.dismissTitle") : t("sources.badges.resolveTitle")}
          description={deciding === "dismissed" ? t("sources.badges.dismissDescription") : t("sources.badges.resolveDescription")}
          confirm={deciding === "dismissed" ? t("sources.badges.dismiss") : t("sources.badges.resolve")} fieldLabel={t("sources.badges.fields.note")}
          onSubmit={async (note) => {
            await call("POST", `/v1/badges/reports/${r.public_id}/resolve`, { status: deciding, note: orNull(note) })
            toast.success(deciding === "dismissed" ? t("sources.badges.toast.reportDismissed") : t("sources.badges.toast.reportResolved"))
            setSelected(null); list.reload()
          }} />
      )}
    </div>
  )
}
