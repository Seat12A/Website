/*
 * Building blocks shared by the staff screens (instruction tab, history, actions menu, queue, drafts, reference facts):
 * loading hook, error mapping, write helper with toasts, section frame, reason dialog, "disabled because…" tooltip.
 */
import * as React from "react"
import { toast } from "sonner"
import { ArrowUpRightIcon } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { LOCALE_TAGS } from "@/i18n/config"
import { hasKey } from "@/i18n/index"
import { errorMessage } from "@/lib/errors"
import { safeUrl, sourceLabel } from "@/lib/labels.js"
import { signInHref, TowerError } from "@/lib/tower-browser"

/* ---------- Tower shapes used by several screens (field names from docs/tower/api-reference.md) ---------- */

export interface CaseOut {
  short_id: string; public_id: string; kind: string; status: string; x_post_id: string | null; title: string | null
  priority: number; assigned_to: string | null; published_url: string | null; discord_thread_id?: string | null
  request_count?: number; risk?: string; investigator_id?: string | null; draft_id?: string | null
  version: number; created_at: string; updated_at: string
}

/* ---------- Loading ---------- */

export function useLoad<T>(load: () => Promise<T>, deps: React.DependencyList) {
  const [state, setState] = React.useState<{ data: T | null; error: unknown; loading: boolean }>({ data: null, error: null, loading: true })
  const seq = React.useRef(0)
  const run = React.useCallback(async () => {
    const n = ++seq.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await load()
      if (n === seq.current) setState({ data, error: null, loading: false })
    } catch (error) {
      if (n === seq.current) setState((s) => ({ data: s.data, error, loading: false }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  React.useEffect(() => { run() }, [run])
  return { ...state, reload: run, setData: (data: T) => setState((s) => ({ ...s, data })) }
}

/* ---------- Errors and writes ---------- */

/** One sentence for a Tower error: staff.errors.<CODE> first, then the shared mapping. */
export function useStaffError() {
  const { t, locale, f } = useI18n()
  return React.useCallback((e: unknown) =>
    e instanceof TowerError && e.code && hasKey(locale, `staff.errors.${e.code}`) ? t(`staff.errors.${e.code}`) : errorMessage(e, t, locale, f), [t, locale, f])
}

/** Runs a write: busy flag, success toast, error toast (or `onError`). Returns the result, or undefined on failure. */
export function useAction() {
  const message = useStaffError()
  const [busy, setBusy] = React.useState(false)
  const run = React.useCallback(async <T,>(fn: () => Promise<T>, opts: { success?: string; onError?: (m: string) => void } = {}): Promise<{ data: T } | undefined> => {
    setBusy(true)
    try {
      const data = await fn()
      if (opts.success) toast.success(opts.success)
      return { data }
    } catch (e) {
      const m = message(e)
      if (opts.onError) opts.onError(m); else toast.error(m)
      return undefined
    } finally { setBusy(false) }
  }, [message])
  return { busy, run }
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n()
  const message = useStaffError()
  return (
    <Alert variant="destructive">
      <AlertTitle>{t("staff.common.loadFailed")}</AlertTitle>
      <AlertDescription>{message(error)}</AlertDescription>
      {onRetry && <AlertAction><Button variant="outline" size="sm" onClick={onRetry}>{t("common.retry")}</Button></AlertAction>}
    </Alert>
  )
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
    </div>
  )
}

/** Submit button with a spinner while busy. */
export function BusyButton({ busy, children, ...props }: React.ComponentProps<typeof Button> & { busy?: boolean }) {
  return <Button {...props} disabled={busy || props.disabled}>{busy && <Spinner data-icon="inline-start" />}{children}</Button>
}

/* ---------- Permissions ---------- */

/** Page gate: loading → skeleton, visitor → sign-in, signed in without the permission → no access. */
export function AccessGate({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { t } = useI18n()
  const { status, has } = useSession()
  if (status === "loading") return <ListSkeleton />
  if (status === "visitor") {
    return (
      <Empty>
        <EmptyHeader><EmptyTitle>{t("staff.gate.visitorTitle")}</EmptyTitle><EmptyDescription>{t("staff.gate.visitorDescription")}</EmptyDescription></EmptyHeader>
        <EmptyContent><Button asChild><a href={signInHref()}>{t("common.signIn")}</a></Button></EmptyContent>
      </Empty>
    )
  }
  if (!has(permission)) {
    return (
      <Empty>
        <EmptyHeader><EmptyTitle>{t("staff.gate.noAccessTitle")}</EmptyTitle><EmptyDescription>{t("staff.gate.noAccessDescription")}</EmptyDescription></EmptyHeader>
      </Empty>
    )
  }
  return <>{children}</>
}

/** Wraps a button that is disabled for a stated reason: the reason shows in a tooltip (hover and keyboard focus). */
export function WithWhy({ why, children }: { why: string | null | undefined; children: React.ReactElement<{ disabled?: boolean }> }) {
  if (!why) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0} className="inline-flex rounded-4xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">{React.cloneElement(children, { disabled: true })}</span></TooltipTrigger>
      <TooltipContent>{why}</TooltipContent>
    </Tooltip>
  )
}

/** The account that wrote a draft: Tower may send the account id or its display name, so both are compared. */
export function useIsMe() {
  const { me } = useSession()
  return React.useCallback((who: string | null | undefined) => !!me && !!who && (who === me.id || who === me.display_name), [me])
}

/* ---------- Layout ---------- */

export function Section({ title, description, actions, children }: { title: string; description?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 py-6 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-base font-semibold">{title}</h3>
          {description && <p className="max-w-prose text-sm text-muted-foreground text-pretty">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

export function Sections({ children }: { children: React.ReactNode[] }) {
  const items = React.Children.toArray(children).filter(Boolean)
  return <div className="flex flex-col">{items.map((c, i) => <React.Fragment key={i}>{i > 0 && <Separator />}{c}</React.Fragment>)}</div>
}

/** A labelled value in a definition list. */
export function Term({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm text-pretty whitespace-pre-line">{children}</dd>
    </div>
  )
}

export function ExtLink({ url, className }: { url: string | null | undefined; className?: string }) {
  const href = safeUrl(url)
  if (!href) return null
  const { host, path } = sourceLabel(href) as { host: string; path: string }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className ?? "inline-flex max-w-full items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"}>
      <span className="truncate">{host}{path}</span><ArrowUpRightIcon className="size-3 shrink-0" />
    </a>
  )
}

/** One-line number with at most one decimal (scores). */
export function useDecimal() {
  const { locale } = useI18n()
  return React.useMemo(() => { const nf = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 1 }); return (n: number) => nf.format(n) }, [locale])
}

/* ---------- Dialog asking for a reason ---------- */

export function ReasonDialog({ open, onOpenChange, title, description, label, required = true, confirmLabel, destructive, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; label?: string; required?: boolean
  confirmLabel: string; destructive?: boolean; onConfirm: (reason: string) => Promise<boolean>
}) {
  const { t } = useI18n()
  const [reason, setReason] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => { if (open) { setReason(""); setTouched(false) } }, [open])
  const invalid = required && touched && !reason.trim()
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (required && !reason.trim()) return
    setBusy(true)
    const ok = await onConfirm(reason.trim())
    setBusy(false)
    if (ok) onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="contents">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={invalid || undefined}>
              <FieldLabel htmlFor="reason-dialog">{label ?? t("staff.common.reason")}{!required && <span className="font-normal text-muted-foreground">{t("common.optional")}</span>}</FieldLabel>
              <Textarea id="reason-dialog" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={invalid || undefined} maxLength={1000} rows={3} />
              {invalid && <FieldError>{t("staff.common.reasonRequired")}</FieldError>}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <BusyButton type="submit" busy={busy} variant={destructive ? "destructive" : "default"}>{confirmLabel}</BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
