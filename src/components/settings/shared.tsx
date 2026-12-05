/* Small pieces shared by the settings sections: loading a resource, the loading and failure states, copying. */
import * as React from "react"
import { toast } from "sonner"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/i18n/react"
import { accountError } from "@/lib/account-errors"

export interface Loaded<T> { data: T | null; error: string | null; loading: boolean; reload: () => Promise<void>; set: React.Dispatch<React.SetStateAction<T | null>> }

/** Loads a resource once (and again on reload()); the error is already a sentence in the person's language. */
export function useLoad<T>(load: () => Promise<T>): Loaded<T> {
  const { t, locale, f } = useI18n()
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const ref = React.useRef(load)
  ref.current = load
  const reload = React.useCallback(async () => {
    try { setData(await ref.current()); setError(null) } catch (e) { setError(accountError(e, t, locale, f)) } finally { setLoading(false) }
  }, [t, locale, f])
  React.useEffect(() => { reload() }, [reload])
  return { data, error, loading, reload, set: setData }
}

export function SectionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  )
}

export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <Alert variant="destructive">
      <AlertTitle>{t("settings.loadFailed")}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction><Button size="xs" variant="outline" onClick={onRetry}>{t("common.retry")}</Button></AlertAction>
    </Alert>
  )
}

export function useCopy() {
  const { t } = useI18n()
  return React.useCallback(async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(t("common.copied")) } catch { toast.error(t("settings.copyFailed")) }
  }, [t])
}

/** The address of the current page with ?parametres=<section>, to come back to a settings section after a redirect. */
export function settingsUrl(section: string) {
  const url = new URL(location.href)
  url.searchParams.set("parametres", section)
  url.searchParams.delete("error")
  return url.toString()
}

/* Confirmation of an irreversible action. `onConfirm` may be async; the dialog stays open and busy until it settles. */
export function ConfirmDialog({ open, onOpenChange, title, description, action, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; action: string; onConfirm: () => Promise<void>
}) {
  const { t } = useI18n()
  const [busy, setBusy] = React.useState(false)
  return (
    <AlertDialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={async (e) => {
            e.preventDefault()
            setBusy(true)
            try { await onConfirm() } finally { setBusy(false); onOpenChange(false) }
          }}>
            {busy && <Spinner data-icon="inline-start" />}{action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function settingsPath(section: string) {
  const url = new URL(settingsUrl(section))
  return url.pathname + url.search
}
