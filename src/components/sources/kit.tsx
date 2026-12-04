/*
 * Shared pieces of the three "sources" screens (registry, watchlist, badges): loading hook, permission gate, error
 * alert, pager, reason dialog, search box, definition lists. Nothing here knows about a particular endpoint.
 */
import * as React from "react"
import { AlertCircleIcon, ChevronLeftIcon, ChevronRightIcon, LockIcon, LogInIcon, SearchIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { errorMessage } from "@/lib/errors"
import { signInHref, TowerError } from "@/lib/tower-browser"

/* ---------- errors ---------- */

/** Message for an error from Tower: this namespace's own sentence for a code (sources.errors.<code>), else the shared one. */
export function useErrorText() {
  const { t, locale, f } = useI18n()
  return React.useCallback((e: unknown) => {
    if (e instanceof TowerError && e.code && hasKey(locale, `sources.errors.${e.code}`)) return t(`sources.errors.${e.code}`)
    return errorMessage(e, t, locale, f)
  }, [t, locale, f])
}

/* ---------- loading ---------- */

export interface Async<T> { data: T | null; error: unknown; loading: boolean; reload: () => void; setData: (d: T | null | ((prev: T | null) => T | null)) => void }

/** Runs `fn` when `deps` change (or `reload()` is called); keeps the previous data on screen while reloading. */
export function useAsync<T>(fn: () => Promise<T>, deps: React.DependencyList, enabled = true): Async<T> {
  const [state, setState] = React.useState<{ data: T | null; error: unknown; loading: boolean }>({ data: null, error: null, loading: enabled })
  const [tick, setTick] = React.useState(0)
  const latest = React.useRef(fn)
  latest.current = fn
  React.useEffect(() => {
    if (!enabled) return
    let live = true
    setState((s) => ({ ...s, loading: true, error: null }))
    latest.current().then(
      (data) => live && setState({ data, error: null, loading: false }),
      (error) => live && setState((s) => ({ ...s, error, loading: false })),
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled])
  const reload = React.useCallback(() => setTick((n) => n + 1), [])
  const setData = React.useCallback((d: T | null | ((prev: T | null) => T | null)) =>
    setState((s) => ({ ...s, data: typeof d === "function" ? (d as (p: T | null) => T | null)(s.data) : d })), [])
  return { ...state, reload, setData }
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => { const id = window.setTimeout(() => setV(value), ms); return () => window.clearTimeout(id) }, [value, ms])
  return v
}

/* ---------- gate ---------- */

/** Loading skeleton while the session is read; sign-in prompt for a visitor; explanation without the permission. */
export function PageGate({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { t } = useI18n()
  const { status, has } = useSession()
  if (status === "loading") return <TableSkeleton rows={6} />
  if (status === "visitor") {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><LogInIcon /></EmptyMedia>
          <EmptyTitle>{t("sources.gate.visitorTitle")}</EmptyTitle>
          <EmptyDescription>{t("sources.gate.visitorDescription")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild><a href={signInHref()}>{t("common.signIn")}</a></Button>
        </EmptyContent>
      </Empty>
    )
  }
  if (!has(permission)) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><LockIcon /></EmptyMedia>
          <EmptyTitle>{t("sources.gate.deniedTitle")}</EmptyTitle>
          <EmptyDescription>{t("sources.gate.deniedDescription", { permission })}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return <>{children}</>
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-2" role="status" aria-label={t("common.loading")}>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
    </div>
  )
}

export function ErrorAlert({ error, onRetry, title }: { error: unknown; onRetry?: () => void; title?: string }) {
  const { t } = useI18n()
  const text = useErrorText()
  return (
    <Alert variant="destructive">
      <AlertCircleIcon />
      <AlertTitle>{title ?? t("sources.shared.loadFailed")}</AlertTitle>
      <AlertDescription>
        <p>{text(error)}</p>
        {onRetry && <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>{t("common.retry")}</Button>}
      </AlertDescription>
    </Alert>
  )
}

/* ---------- list helpers ---------- */

/** Lists come back as bare arrays: ask for one more row than the page to know whether a next page exists. */
export const PAGE_SIZE = 25

export function Pager({ page, hasNext, onPage, busy }: { page: number; hasNext: boolean; onPage: (p: number) => void; busy?: boolean }) {
  const { t } = useI18n()
  if (page === 0 && !hasNext) return null
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground tabular-nums">{t("sources.shared.page", { page: page + 1 })}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page === 0 || busy} onClick={() => onPage(page - 1)}>
          <ChevronLeftIcon data-icon="inline-start" />{t("common.previous")}
        </Button>
        <Button variant="outline" size="sm" disabled={!hasNext || busy} onClick={() => onPage(page + 1)}>
          {t("common.next")}<ChevronRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}

/** Search field; "/" focuses it from anywhere on the page, like in Linear. */
export function SearchBox({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  const ref = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return
      e.preventDefault(); ref.current?.focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
  return (
    <InputGroup className={className}>
      <InputGroupAddon><SearchIcon /></InputGroupAddon>
      <InputGroupInput ref={ref} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
      <InputGroupAddon align="inline-end" className="max-md:hidden"><Kbd>/</Kbd></InputGroupAddon>
    </InputGroup>
  )
}

/* ---------- definition lists ---------- */

export function Facts({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">{children}</dl>
}
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  )
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-base font-semibold tracking-tight">{children}</h3>
}

/* ---------- reason dialog ---------- */

interface ReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirm: string
  /** Irreversible or hard to undo: an AlertDialog instead of a Dialog. */
  destructive?: boolean
  required?: boolean
  fieldLabel?: string
  fieldDescription?: string
  onSubmit: (reason: string) => Promise<void>
}

/** Asks for a reason (a sentence) before an action, and shows Tower's refusal in place if there is one. */
export function ReasonDialog({ open, onOpenChange, title, description, confirm, destructive, required = true, fieldLabel, fieldDescription, onSubmit }: ReasonDialogProps) {
  const { t } = useI18n()
  const text = useErrorText()
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const id = React.useId()
  React.useEffect(() => { if (open) { setReason(""); setError(null); setBusy(false) } }, [open])

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    setBusy(true); setError(null)
    try { await onSubmit(reason.trim()); onOpenChange(false) } catch (err) { setError(text(err)) } finally { setBusy(false) }
  }
  const disabled = busy || (required && !reason.trim())
  const body = (
    <FieldGroup>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor={id}>{fieldLabel ?? t("common.reason")}{!required && <span className="font-normal text-muted-foreground">{t("sources.shared.optionalSuffix")}</span>}</FieldLabel>
        <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("common.reasonPlaceholder")} maxLength={2000} aria-invalid={!!error || undefined} rows={3} />
        {fieldDescription && <FieldDescription>{fieldDescription}</FieldDescription>}
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </FieldGroup>
  )
  const confirmButton = (
    <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={disabled}>
      {busy && <Spinner data-icon="inline-start" />}{confirm}
    </Button>
  )
  if (destructive) {
    return (
      <AlertDialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
        <AlertDialogContent>
          <form className="contents" onSubmit={submit}>
            <AlertDialogHeader>
              <AlertDialogTitle>{title}</AlertDialogTitle>
              {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
            </AlertDialogHeader>
            {body}
            <AlertDialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
              {confirmButton}
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    )
  }
  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="sm:max-w-md">
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
          </DialogHeader>
          {body}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            {confirmButton}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Splits a textarea into a list: one value per line (or comma), trimmed, no duplicates. */
export const toList = (s: string) => [...new Set(s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))]
/** "" → null for nullable text fields. */
export const orNull = (s: string) => (s.trim() ? s.trim() : null)
/** Identifier of a Wikidata entity → its public page. */
export const wikidataUrl = (qid: string) => `https://www.wikidata.org/wiki/${encodeURIComponent(qid)}`

/** Label of an enum value under sources.<prefix>.<value>, or the raw value when this namespace has no label for it. */
export function optionLabel(t: (k: string) => string, locale: import("@/i18n/config").Locale, prefix: string, value: string | null | undefined) {
  if (!value) return ""
  return hasKey(locale, `sources.${prefix}.${value}`) ? t(`sources.${prefix}.${value}`) : value
}

/** Scrolling body of a Sheet, between its header and its footer. */
export function SheetBody({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-6">{children}</div>
}
