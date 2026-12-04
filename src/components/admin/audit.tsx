import { CopyIcon, ShieldAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useI18n } from "@/i18n/react"
import type { AuditEntry } from "./types"

export function OutcomeBadge({ outcome }: { outcome: string }) {
  const { t } = useI18n()
  return <Badge variant={outcome === "denied" ? "destructive" : "secondary"}>{t(`admin.audit.outcome.${outcome}`)}</Badge>
}

export function CriticalBadge() {
  const { t } = useI18n()
  return <Badge variant="outline"><ShieldAlertIcon data-icon="inline-start" />{t("admin.matrix.critical")}</Badge>
}

const target = (e: AuditEntry) => [e.target_type, e.target_id].filter(Boolean).join(" ")

/* Rows of the audit log. `compact` hides the account column (the account page already says who). */
export function AuditTable({ items, onSelect, compact = false }: { items: AuditEntry[]; onSelect: (e: AuditEntry) => void; compact?: boolean }) {
  const { t, f } = useI18n()
  return (
    <Table>
      <TableHeader className="sticky top-0 z-10 bg-background">
        <TableRow className="hover:bg-transparent">
          <TableHead>{t("admin.audit.columns.when")}</TableHead>
          <TableHead>{t("admin.audit.columns.action")}</TableHead>
          {!compact && <TableHead className="hidden md:table-cell">{t("admin.audit.columns.actor")}</TableHead>}
          <TableHead className="hidden lg:table-cell">{t("admin.audit.columns.target")}</TableHead>
          <TableHead>{t("admin.audit.columns.outcome")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((e) => (
          <TableRow key={e.id} className="cursor-pointer" onClick={() => onSelect(e)}>
            <TableCell className="text-muted-foreground tabular-nums" title={f.dateTime(e.created_at)}>{f.relative(e.created_at)}</TableCell>
            <TableCell>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="font-mono text-xs underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none" onClick={(ev) => { ev.stopPropagation(); onSelect(e) }}>{e.action}</button>
                {e.critical && <CriticalBadge />}
              </div>
            </TableCell>
            {!compact && <TableCell className="hidden text-muted-foreground md:table-cell">{e.account_id ? t("admin.audit.account", { id: e.account_id }) : e.actor}</TableCell>}
            <TableCell className="hidden max-w-64 truncate font-mono text-xs text-muted-foreground lg:table-cell" title={target(e)}>{target(e) || t("common.none")}</TableCell>
            <TableCell><OutcomeBadge outcome={e.outcome} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function AuditSheet({ entry, onClose }: { entry: AuditEntry | null; onClose: () => void }) {
  const { t, f } = useI18n()
  const json = entry ? JSON.stringify(entry.data, null, 2) : ""
  const rows: [string, string | null][] = entry ? [
    [t("admin.audit.columns.when"), f.dateTime(entry.created_at)],
    [t("admin.audit.columns.actor"), entry.actor],
    [t("admin.audit.fields.account"), entry.account_id],
    [t("admin.audit.fields.channel"), entry.channel],
    [t("admin.audit.columns.target"), target(entry) || null],
    [t("admin.audit.fields.reason"), entry.reason],
    [t("admin.audit.fields.request"), entry.request_id],
  ] : []
  return (
    <Sheet open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="data-[side=right]:sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="flex flex-wrap items-center gap-2 font-mono text-base">{entry?.action}</SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-2">
            {entry && <OutcomeBadge outcome={entry.outcome} />}
            {entry?.critical && <CriticalBadge />}
            {entry && <span className="text-muted-foreground">{t("admin.audit.entryId", { id: entry.id })}</span>}
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-6 px-4 pb-6">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {rows.filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>
              ))}
            </dl>
            <Separator />
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{t("admin.audit.data")}</h3>
                <Button variant="ghost" size="xs" onClick={() => { void navigator.clipboard?.writeText(json); toast.success(t("common.copied")) }}>
                  <CopyIcon data-icon="inline-start" />{t("common.copy")}
                </Button>
              </div>
              <pre className="max-w-full overflow-x-auto rounded-2xl bg-muted p-3 font-mono text-xs leading-relaxed">{json}</pre>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
