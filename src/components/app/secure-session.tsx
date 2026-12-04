/*
 * Critical permissions (roles, personal permissions, audit log, bans, quotas) only work in a secure session
 * (docs/tower/auth.md). Before such an action, call:
 *
 *   const { ensureSecure } = useSecureSession()
 *   if (!(await ensureSecure())) return      // the person cancelled
 *
 * If the session is already secure it resolves at once; otherwise a dialog asks for the security key, a TOTP code or a
 * recovery code (POST /v1/auth/secure/options then /v1/auth/secure), refreshes the session, and resolves true.
 */
import * as React from "react"
import { KeyRoundIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "sonner"
import { useI18n } from "@/i18n/react"
import { call, cancelled, passkeysSupported, signChallenge, TowerError } from "@/lib/tower-browser"
import { accountError } from "@/lib/account-errors"
import { useSession } from "@/components/app/session"

const Ctx = React.createContext<{ ensureSecure: () => Promise<boolean> }>({ ensureSecure: async () => false })
export const useSecureSession = () => React.useContext(Ctx)

export function SecureSessionProvider({ children }: { children: React.ReactNode }) {
  const { t, locale, f } = useI18n()
  const { session, refresh } = useSession()
  const [open, setOpen] = React.useState(false)
  const [mode, setMode] = React.useState<"code" | "recovery">("code")
  const [code, setCode] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const resolver = React.useRef<((ok: boolean) => void) | null>(null)

  const ensureSecure = React.useCallback(() => {
    if (session?.secure) return Promise.resolve(true)
    setOpen(true); setError(null); setCode("")
    return new Promise<boolean>((resolve) => { resolver.current = resolve })
  }, [session?.secure])

  const finish = (ok: boolean) => { setOpen(false); resolver.current?.(ok); resolver.current = null }

  async function submit(body: Record<string, unknown>) {
    setBusy(true); setError(null)
    try {
      await call("POST", "/v1/auth/secure", body)
      await refresh()
      toast.success(t("common.secure.opened"))
      finish(true)
    } catch (e) {
      const typed = "totp_code" in body || "recovery_code" in body
      if (!cancelled(e)) setError(typed && e instanceof TowerError && e.code === "TWR-AUTH-011" ? t("account.codeRefused") : accountError(e, t, locale, f))
    } finally { setBusy(false) }
  }
  async function useKey() {
    setBusy(true); setError(null)
    try {
      const { handle, options } = await call<{ handle: string; options: unknown }>("POST", "/v1/auth/secure/options")
      const credential = await signChallenge(options)
      setBusy(false)
      await submit({ handle, credential })
    } catch (e) {
      setBusy(false)
      if (!cancelled(e)) setError(accountError(e, t, locale, f))
    }
  }

  return (
    <Ctx.Provider value={{ ensureSecure }}>
      {children}
      <Dialog open={open} onOpenChange={(v) => !v && finish(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("common.secure.title")}</DialogTitle>
            <DialogDescription>{t("common.secure.description")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {passkeysSupported() && (
              <>
                <Button onClick={useKey} disabled={busy}>
                  {busy ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
                  {t("common.secure.useKey")}
                </Button>
                <FieldSeparator>{t("common.secure.code")}</FieldSeparator>
              </>
            )}
            <form className="contents" onSubmit={(e) => { e.preventDefault(); submit(mode === "code" ? { totp_code: code } : { recovery_code: code.trim() }) }}>
              <Field data-invalid={!!error || undefined}>
                {mode === "code" ? (
                  <>
                    <FieldLabel htmlFor="secure-code" className="sr-only">{t("common.secure.code")}</FieldLabel>
                    <InputOTP id="secure-code" maxLength={6} value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code">
                      <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
                    </InputOTP>
                  </>
                ) : (
                  <>
                    <FieldLabel htmlFor="secure-recovery">{t("common.secure.recovery")}</FieldLabel>
                    <Input id="secure-recovery" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" aria-invalid={!!error || undefined} />
                  </>
                )}
                {error && <FieldError>{error}</FieldError>}
                <FieldDescription>
                  <button type="button" className="underline underline-offset-4" onClick={() => { setMode(mode === "code" ? "recovery" : "code"); setCode(""); setError(null) }}>
                    {mode === "code" ? t("common.secure.recovery") : t("common.secure.code")}
                  </button>
                </FieldDescription>
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => finish(false)}>{t("common.cancel")}</Button>
                <Button type="submit" disabled={busy || (mode === "code" ? code.length !== 6 : !code.trim())}>
                  {busy && <Spinner data-icon="inline-start" />}
                  {t("common.secure.open")}
                </Button>
              </DialogFooter>
            </form>
          </FieldGroup>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  )
}
