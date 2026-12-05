import * as React from "react"
import { TowerError } from "@/lib/tower-browser"
import { errorMessage } from "@/lib/errors"
import { hasKey } from "@/i18n/index"
import { useI18n } from "@/i18n/react"

/* Loads data from Tower; keeps the previous data while reloading. `enabled=false` waits (e.g. for a secure session). */
export function useLoad<T>(fn: () => Promise<T>, deps: React.DependencyList, enabled = true) {
  const [state, setState] = React.useState<{ data: T | null; error: unknown; loading: boolean }>({ data: null, error: null, loading: enabled })
  const [tick, setTick] = React.useState(0)
  React.useEffect(() => {
    if (!enabled) return
    let live = true
    setState((s) => ({ ...s, loading: true, error: null }))
    fn().then(
      (data) => live && setState({ data, error: null, loading: false }),
      (error) => live && setState({ data: null, error, loading: false }),
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled])
  const reload = React.useCallback(() => setTick((n) => n + 1), [])
  return { ...state, reload, setData: (data: T) => setState((s) => ({ ...s, data })) }
}

/* One sentence for a Tower error: admin-specific codes first (admin.errors.*), then the shared ones. */
export function useAdminError() {
  const { t, locale, f } = useI18n()
  return React.useCallback((e: unknown) =>
    e instanceof TowerError && e.code && hasKey(locale, `admin.apiErrors.${e.code}`) ? t(`admin.apiErrors.${e.code}`) : errorMessage(e, t, locale, f),
  [t, locale, f])
}

export const useDebounced = <T,>(value: T, ms = 350) => {
  const [v, setV] = React.useState(value)
  React.useEffect(() => { const id = window.setTimeout(() => setV(value), ms); return () => window.clearTimeout(id) }, [value, ms])
  return v
}
