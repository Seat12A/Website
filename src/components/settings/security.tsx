import * as React from "react"
import { toast } from "sonner"
import { CopyIcon, DownloadIcon, ExternalLinkIcon, KeyRoundIcon, LockIcon, LockOpenIcon, RefreshCwIcon, SmartphoneIcon, Trash2Icon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { Separator } from "@/components/ui/separator"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { addPasskey, call, cancelled, passkeysSupported, TowerError } from "@/lib/tower-browser"
import { accountError } from "@/lib/account-errors"
import { useSession } from "@/components/app/session"
import { useSecureSession } from "@/components/app/secure-session"
import { ConfirmDialog, SectionError, SectionSkeleton, useCopy, useLoad } from "@/components/settings/shared"

interface Credential { id: string; name: string | null; passkey: boolean; ops_trusted: boolean; created_at: string; last_used_at: string | null }
interface Factors { credentials: Credential[]; totp: boolean; recovery_codes_left: number }
interface Enroll { otpauth_uri: string; secret: string }

/* Second factors and the secure session (docs/tower/auth.md § Session sécurisée et permissions critiques). */
export function SecuritySettings() {
  const state = useLoad(() => call<Factors>("GET", "/v1/auth/factors"))
  const { ensureSecure } = useSecureSession()
  if (state.loading) return <SectionSkeleton />
  if (!state.data) return <SectionError message={state.error ?? ""} onRetry={state.reload} />
  const factors = state.data
  const hasFactor = factors.credentials.length > 0 || factors.totp
  /* The first factor needs a recent sign-in; the next ones (and every removal) need a secure session. */
  const guard = () => (hasFactor ? ensureSecure() : Promise.resolve(true))
  return (
    <div className="flex flex-col gap-8">
      <SecureBlock hasFactor={hasFactor} />
      <KeysBlock factors={factors} guard={guard} reload={state.reload} />
      <TotpBlock factors={factors} guard={guard} reload={state.reload} />
    </div>
  )
}

function SecureBlock({ hasFactor }: { hasFactor: boolean }) {
  const { t, f, locale } = useI18n()
  const { session, refresh } = useSession()
  const { ensureSecure } = useSecureSession()
  const [busy, setBusy] = React.useState(false)
  const secure = !!session?.secure
  const factor = session?.secure_factor
    ? (hasKey(locale, `settings.security.factorNames.${session.secure_factor}`) ? t(`settings.security.factorNames.${session.secure_factor}`) : session.secure_factor)
    : null
  async function close() {
    setBusy(true)
    try { await call("DELETE", "/v1/auth/secure"); await refresh(); toast.success(t("common.secure.closed")) }
    catch (e) { toast.error(accountError(e, t, locale, f)) }
    finally { setBusy(false) }
  }
  return (
    <FieldSet>
      <FieldLegend>{t("settings.security.secureTitle")}</FieldLegend>
      <FieldDescription>{t("settings.security.secureDescription")}</FieldDescription>
      <Item className="px-0 py-2.5">
        <ItemMedia variant="icon">{secure ? <LockOpenIcon /> : <LockIcon />}</ItemMedia>
        <ItemContent>
          <ItemTitle>
            {secure ? t("settings.security.secureOpen") : t("settings.security.secureClosed")}
            {secure && <Badge variant="secondary">{t("common.secure.badge")}</Badge>}
          </ItemTitle>
          {secure && factor && <ItemDescription>{t("settings.security.secureWith", { factor })}</ItemDescription>}
          {!secure && !hasFactor && <ItemDescription>{t("common.secure.noFactor")}</ItemDescription>}
        </ItemContent>
        <ItemActions>
          {secure ? (
            <Button variant="outline" size="sm" onClick={close} disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}{t("common.secure.close")}
            </Button>
          ) : (
            <Button size="sm" onClick={() => { ensureSecure() }} disabled={!hasFactor}>{t("common.secure.title")}</Button>
          )}
        </ItemActions>
      </Item>
    </FieldSet>
  )
}

function KeysBlock({ factors, guard, reload }: { factors: Factors; guard: () => Promise<boolean>; reload: () => Promise<void> }) {
  const { t, f, locale } = useI18n()
  const [name, setName] = React.useState("")
  const [adding, setAdding] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [removing, setRemoving] = React.useState<Credential | null>(null)
  const { ensureSecure } = useSecureSession()
  const supported = passkeysSupported()

  async function add(ev: React.FormEvent) {
    ev.preventDefault()
    setError(null)
    if (!(await guard())) return
    setAdding(true)
    try {
      await addPasskey(name.trim(), false)
      toast.success(t("settings.security.keyAdded")); setName("")
      await reload()
    } catch (e) { if (!cancelled(e)) setError(accountError(e, t, locale, f)) }
    finally { setAdding(false) }
  }
  async function remove(c: Credential) {
    if (!(await ensureSecure())) return   // removal always needs a secure session
    try { await call("DELETE", `/v1/auth/webauthn/${encodeURIComponent(c.id)}`); toast.success(t("settings.security.keyRemoved")); await reload() }
    catch (e) { toast.error(accountError(e, t, locale, f)) }
  }

  return (
    <FieldSet>
      <FieldLegend>{t("settings.security.keysTitle")}</FieldLegend>
      <FieldDescription>{t("settings.security.keysDescription")}</FieldDescription>
      {factors.credentials.length > 0 && (
        <ItemGroup className="gap-0">
          {factors.credentials.map((c, i) => (
            <div key={c.id} className="contents">
              {i > 0 && <ItemSeparator className="my-0" />}
              <Item className="px-0 py-2.5">
                <ItemMedia variant="icon"><KeyRoundIcon /></ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    {c.name ?? t("settings.security.keyUnnamed")}
                    <Badge variant="outline">{c.passkey ? t("settings.security.kindPasskey") : t("settings.security.kindKey")}</Badge>
                  </ItemTitle>
                  <ItemDescription className="text-xs">
                    {t("settings.signIn.added", { date: f.date(c.created_at) })}
                  </ItemDescription>
                  <ItemDescription className="text-xs">
                    {c.last_used_at ? t("settings.security.lastUsed", { when: f.relative(c.last_used_at) }) : t("settings.security.neverUsed")}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Button variant="ghost" size="sm" onClick={() => setRemoving(c)}>
                    <Trash2Icon data-icon="inline-start" />{t("settings.signIn.remove")}
                  </Button>
                </ItemActions>
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
      <form onSubmit={add}>
        <Field data-invalid={!!error || undefined}>
          <FieldLabel htmlFor="key-name">{t("settings.signIn.passkeyName")}</FieldLabel>
          <div className="flex gap-2 max-sm:flex-col">
            <Input id="key-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t("settings.security.keyPlaceholder")} disabled={!supported} aria-invalid={!!error || undefined} className="sm:max-w-xs" />
            <Button type="submit" variant="outline" disabled={adding || !supported}>
              {adding ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
              {t("settings.security.keyAdd")}
            </Button>
          </div>
          {error && <FieldError>{error}</FieldError>}
          <FieldDescription>{supported ? t("settings.security.keyAddNote") : t("settings.signIn.passkeyUnsupported")}</FieldDescription>
        </Field>
      </form>
      <ConfirmDialog
        open={!!removing} onOpenChange={(v) => !v && setRemoving(null)}
        title={t("settings.security.keyRemoveTitle", { name: removing?.name ?? t("settings.security.keyUnnamed") })}
        description={t("settings.security.keyRemoveDescription")}
        action={t("settings.signIn.remove")}
        onConfirm={async () => { if (removing) await remove(removing) }}
      />
    </FieldSet>
  )
}

const groups = (secret: string) => secret.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim()

function TotpBlock({ factors, guard, reload }: { factors: Factors; guard: () => Promise<boolean>; reload: () => Promise<void> }) {
  const { t, f, locale } = useI18n()
  const { ensureSecure } = useSecureSession()
  const [starting, setStarting] = React.useState(false)
  const [enroll, setEnroll] = React.useState<Enroll | null>(null)
  const [codes, setCodes] = React.useState<string[] | null>(null)
  const [removing, setRemoving] = React.useState(false)
  const [regenerating, setRegenerating] = React.useState(false)

  async function start() {
    if (!(await guard())) return
    setStarting(true)
    try { setEnroll(await call<Enroll>("POST", "/v1/auth/totp")) }
    catch (e) { toast.error(accountError(e, t, locale, f)) }
    finally { setStarting(false) }
  }
  async function removeTotp() {
    if (!(await ensureSecure())) return
    try { await call("DELETE", "/v1/auth/totp"); toast.success(t("settings.security.totpRemoved")); await reload() }
    catch (e) { toast.error(accountError(e, t, locale, f)) }
  }
  async function regenerate() {
    if (!(await ensureSecure())) return
    try { setCodes((await call<{ recovery_codes: string[] }>("POST", "/v1/auth/recovery-codes")).recovery_codes); await reload() }
    catch (e) { toast.error(accountError(e, t, locale, f)) }
  }

  return (
    <FieldSet>
      <FieldLegend>{t("settings.security.totpTitle")}</FieldLegend>
      <FieldDescription>{t("settings.security.totpDescription")}</FieldDescription>
      <Item className="px-0 py-2.5">
        <ItemMedia variant="icon"><SmartphoneIcon /></ItemMedia>
        <ItemContent>
          <ItemTitle>
            {t("values.signInMethods.totp")}
            {factors.totp && <Badge variant="secondary">{t("settings.security.totpActive")}</Badge>}
          </ItemTitle>
          {factors.totp && <ItemDescription className="text-xs">{t("settings.security.codesLeft", { count: factors.recovery_codes_left })}</ItemDescription>}
        </ItemContent>
        <ItemActions>
          {factors.totp ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setRegenerating(true)}><RefreshCwIcon data-icon="inline-start" />{t("settings.security.regenerate")}</Button>
              <Button variant="ghost" size="sm" onClick={() => setRemoving(true)}><Trash2Icon data-icon="inline-start" />{t("settings.signIn.remove")}</Button>
            </>
          ) : (
            <Button size="sm" onClick={start} disabled={starting}>
              {starting && <Spinner data-icon="inline-start" />}{t("settings.security.totpSetup")}
            </Button>
          )}
        </ItemActions>
      </Item>
      <TotpSetupDialog enroll={enroll} onClose={() => setEnroll(null)} onDone={async (c) => { setEnroll(null); setCodes(c); await reload() }} />
      <RecoveryCodesDialog codes={codes} onClose={() => setCodes(null)} />
      <ConfirmDialog open={removing} onOpenChange={setRemoving}
        title={t("settings.security.totpRemoveTitle")} description={t("settings.security.totpRemoveDescription")}
        action={t("settings.signIn.remove")} onConfirm={removeTotp} />
      <ConfirmDialog open={regenerating} onOpenChange={setRegenerating}
        title={t("settings.security.regenerateTitle")} description={t("settings.security.regenerateDescription")}
        action={t("settings.security.regenerate")} onConfirm={regenerate} />
    </FieldSet>
  )
}

/* Step 1: add the secret to an app (no QR library in the project: the secret and the otpauth link are shown). */
function TotpSetupDialog({ enroll, onClose, onDone }: { enroll: Enroll | null; onClose: () => void; onDone: (codes: string[]) => void }) {
  const { t, f, locale } = useI18n()
  const copy = useCopy()
  const [code, setCode] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => { if (enroll) { setCode(""); setError(null) } }, [enroll])

  async function confirm(ev: React.FormEvent) {
    ev.preventDefault()
    setBusy(true); setError(null)
    try {
      const { recovery_codes } = await call<{ recovery_codes: string[] }>("POST", "/v1/auth/totp/confirm", { code })
      toast.success(t("settings.security.totpActivated"))
      onDone(recovery_codes)
    } catch (e) {
      setError(e instanceof TowerError && e.code === "TWR-AUTH-011" ? t("settings.security.codeRefused") : accountError(e, t, locale, f))
    } finally { setBusy(false) }
  }
  return (
    <Dialog open={!!enroll} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("settings.security.setupTitle")}</DialogTitle>
          <DialogDescription>{t("settings.security.setupDescription")}</DialogDescription>
        </DialogHeader>
        {enroll && (
          <form onSubmit={confirm} className="flex flex-col gap-6">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="totp-secret">{t("settings.security.secret")}</FieldLabel>
                <div className="flex gap-2">
                  <Input id="totp-secret" readOnly value={groups(enroll.secret)} className="font-mono" onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="outline" size="icon" onClick={() => copy(enroll.secret)} aria-label={t("common.copy")}><CopyIcon /></Button>
                </div>
                <FieldDescription>
                  <a className="inline-flex items-center gap-1 underline underline-offset-4" href={enroll.otpauth_uri}>
                    {t("settings.security.openInApp")}<ExternalLinkIcon className="size-3" />
                  </a>
                </FieldDescription>
              </Field>
              <Field data-invalid={!!error || undefined}>
                <FieldLabel htmlFor="totp-code">{t("settings.security.codeLabel")}</FieldLabel>
                <InputOTP id="totp-code" maxLength={6} value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" autoFocus>
                  <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
                </InputOTP>
                {error && <FieldError>{error}</FieldError>}
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={busy || code.length !== 6}>{busy && <Spinner data-icon="inline-start" />}{t("settings.security.activate")}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* Step 2, or after a regeneration: the ten codes, shown once. */
function RecoveryCodesDialog({ codes, onClose }: { codes: string[] | null; onClose: () => void }) {
  const { t } = useI18n()
  const copy = useCopy()
  const download = () => {
    if (!codes) return
    const blob = new Blob([`${t("settings.security.codesFileHeader")}\n\n${codes.join("\n")}\n`], { type: "text/plain" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob); a.download = "seat12a-recovery-codes.txt"; a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <Dialog open={!!codes} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("settings.security.codesTitle")}</DialogTitle>
          <DialogDescription>{t("settings.security.codesDescription")}</DialogDescription>
        </DialogHeader>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border bg-muted/50 p-4 font-mono text-sm tabular-nums">
          {codes?.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <Separator />
        <DialogFooter className="flex-wrap sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => codes && copy(codes.join("\n"))}><CopyIcon data-icon="inline-start" />{t("settings.security.codesCopy")}</Button>
            <Button variant="outline" size="sm" onClick={download}><DownloadIcon data-icon="inline-start" />{t("settings.security.codesDownload")}</Button>
          </div>
          <Button onClick={onClose}>{t("settings.security.codesDone")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
