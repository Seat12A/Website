/*
 * Sign-in (/connexion). The open methods come from Tower (GET /v1/auth/providers, read by the page on the server): a
 * passkey (WebAuthn, in the browser), a link by e-mail, or a provider, which is a plain link to Tower: Tower sends the
 * person to the provider and back to `back` with its session cookie. Tower sends ?error=TWR-… here when that fails.
 */
import * as React from "react"
import { KeyRoundIcon, LogInIcon, MailIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { useSettings } from "@/components/settings-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/react"
import { hasKey } from "@/i18n/index"
import { call, cancelled, passkeysSupported, signInWithPasskey } from "@/lib/tower-browser"
import { accountError } from "@/lib/account-errors"
import { valueLabel } from "@/lib/format"

type Props = PageProps & { providers: string[]; failed: boolean; api: string; origin: string; back: string; error: string | null }

export function SignInPage(props: Props) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} breadcrumb={[{ key: "account.signIn.title" }]}>
      <SignIn {...props} />
    </AppShell>
  )
}

function SignIn({ providers: methods, failed, api, origin, back, error }: Props) {
  const { t, f, locale } = useI18n()
  const { status, me } = useSession()
  const { openSettings } = useSettings()
  const [busy, setBusy] = React.useState<"passkey" | "email" | null>(null)
  const [problem, setProblem] = React.useState<string | null>(error ? (hasKey(locale, `errors.${error}`) ? t(`errors.${error}`) : t("account.signIn.failed")) : null)
  const [email, setEmail] = React.useState("")
  const [sent, setSent] = React.useState(false)
  const [supported, setSupported] = React.useState(true)
  React.useEffect(() => setSupported(passkeysSupported()), [])
  const providers = methods.filter((m) => m !== "passkey" && m !== "email")
  const returnTo = `${origin}${back}`

  async function passkey() {
    setBusy("passkey"); setProblem(null)
    try { await signInWithPasskey(); location.assign(back) }
    catch (e) { if (!cancelled(e)) setProblem(accountError(e, t, locale, f)); setBusy(null) }
  }
  async function sendLink(ev: React.FormEvent) {
    ev.preventDefault()
    setBusy("email"); setProblem(null)
    try { await call("POST", "/v1/auth/email", { email: email.trim(), return_to: returnTo }); setSent(true) }
    catch (e) { setProblem(accountError(e, t, locale, f)) }
    finally { setBusy(null) }
  }

  return (
    <PageBody className="max-w-sm gap-6 py-10 md:py-16">
      <PageHeader title={t("account.signIn.title")} description={t("account.signIn.description")} />
      {status === "loading" ? (
        <div className="flex flex-col gap-3" aria-hidden><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
      ) : me ? (
        <Alert>
          <AlertTitle>{t("account.signIn.signedIn")}</AlertTitle>
          <AlertDescription>
            <p>{me.display_name ? t("account.signIn.signedInAs", { name: me.display_name }) : t("account.signIn.signedInDescription")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" asChild><a href={back}>{t("account.signIn.continue")}</a></Button>
              <Button size="sm" variant="outline" onClick={() => openSettings("profile")}>{t("account.signIn.settings")}</Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : failed ? (
        <Alert variant="destructive">
          <AlertTitle>{t("account.signIn.unavailable")}</AlertTitle>
          <AlertDescription>{t("account.signIn.unavailableDescription")}</AlertDescription>
        </Alert>
      ) : (
        <>
          {problem && (
            <Alert variant="destructive">
              <AlertTitle>{t("account.signIn.failedTitle")}</AlertTitle>
              <AlertDescription>{problem}</AlertDescription>
            </Alert>
          )}
          {methods.length === 0 && <p className="text-sm text-muted-foreground">{t("account.signIn.noMethods")}</p>}
          <FieldGroup className="gap-4">
            {methods.includes("passkey") && (
              <Field>
                <Button size="lg" onClick={passkey} disabled={!!busy || !supported}>
                  {busy === "passkey" ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
                  {busy === "passkey" ? t("account.signIn.passkeyWaiting") : t("account.signIn.passkey")}
                </Button>
                <FieldDescription>{supported ? t("account.signIn.passkeyNote") : t("account.signIn.passkeyUnsupported")}</FieldDescription>
              </Field>
            )}
            {providers.length > 0 && (
              <Field>
                {providers.map((p) => (
                  <Button key={p} variant="outline" size="lg" asChild>
                    <a href={`${api}/v1/auth/login/${encodeURIComponent(p)}?return_to=${encodeURIComponent(returnTo)}`}>
                      <LogInIcon data-icon="inline-start" />
                      {t("account.signIn.continueWith", { provider: valueLabel(t, locale, "signInMethods", p) || p })}
                    </a>
                  </Button>
                ))}
              </Field>
            )}
            {methods.includes("email") && (
              <>
                {methods.length > 1 && <FieldSeparator>{t("account.signIn.or")}</FieldSeparator>}
                {sent ? (
                  <Alert>
                    <MailIcon />
                    <AlertTitle>{t("account.signIn.sentTitle")}</AlertTitle>
                    <AlertDescription>{t("account.signIn.sentDescription")}</AlertDescription>
                  </Alert>
                ) : (
                  <form onSubmit={sendLink}>
                    <Field>
                      <FieldLabel htmlFor="email">{t("account.signIn.emailLabel")}</FieldLabel>
                      <Input id="email" type="email" required autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("account.signIn.emailPlaceholder")} />
                      <Button type="submit" variant="outline" size="lg" disabled={!!busy}>
                        {busy === "email" ? <Spinner data-icon="inline-start" /> : <MailIcon data-icon="inline-start" />}
                        {t("account.signIn.emailSend")}
                      </Button>
                      <FieldDescription>{t("account.signIn.emailNote")}</FieldDescription>
                    </Field>
                  </form>
                )}
              </>
            )}
          </FieldGroup>
          <p className="text-xs text-muted-foreground text-pretty">{t("account.signIn.firstTime")}</p>
        </>
      )}
    </PageBody>
  )
}
