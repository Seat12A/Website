import * as React from "react"
import { toast } from "sonner"
import { AtSignIcon, KeyRoundIcon, MailIcon, PlusIcon, Trash2Icon, UserRoundIcon } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n/react"
import { addPasskey, apiBase, call, cancelled, passkeysSupported, signInHref } from "@/lib/tower-browser"
import { accountError, needsRecentSignIn } from "@/lib/account-errors"
import { hasKey } from "@/i18n/index"
import { valueLabel } from "@/lib/format"
import { ConfirmDialog, SectionError, SectionSkeleton, settingsPath, settingsUrl, useLoad } from "@/components/settings/shared"

interface Method { kind: string; id: string; label: string | null; created_at: string }

const METHOD_ICONS: Record<string, typeof KeyRoundIcon> = { passkey: KeyRoundIcon, email: MailIcon, x: AtSignIcon }

/* The ways to sign in to this account: list, remove, link another provider, add a passkey (docs/tower/auth.md § Connexion). */
export function SignInSettings() {
  const { t, f, locale } = useI18n()
  const state = useLoad(async () => {
    const [methods, providers] = await Promise.all([
      call<Method[]>("GET", "/v1/auth/methods"),
      call<{ methods: string[] }>("GET", "/v1/auth/providers").catch(() => ({ methods: [] as string[] })),
    ])
    return { methods, providers: providers.methods }
  })
  const [removing, setRemoving] = React.useState<Method | null>(null)
  const [recent, setRecent] = React.useState(false)
  const [name, setName] = React.useState("")
  const [adding, setAdding] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [returned, setReturned] = React.useState<string | null>(null)

  /* Tower sends the person back here with ?error=TWR-… when linking a provider fails. */
  React.useEffect(() => {
    const code = new URLSearchParams(location.search).get("error")
    if (code && /^TWR-[A-Z]+-\d{3}$/.test(code)) {
      setReturned(hasKey(locale, `errors.${code}`) ? t(`errors.${code}`) : t("account.signIn.failed"))
      const url = new URL(location.href); url.searchParams.delete("error"); history.replaceState(null, "", url)
    }
  }, [t, locale])

  if (state.loading) return <SectionSkeleton />
  if (!state.data) return <SectionError message={state.error ?? ""} onRetry={state.reload} />
  const { methods, providers } = state.data
  const linkable = providers.filter((p) => p !== "passkey" && p !== "email" && !methods.some((m) => m.kind === p))
  const methodName = (m: Method) => valueLabel(t, locale, "signInMethods", m.kind) || m.kind

  async function remove(m: Method) {
    try {
      await call("DELETE", `/v1/auth/methods/${encodeURIComponent(m.kind)}/${encodeURIComponent(m.id)}`)
      toast.success(t("settings.signIn.removed"))
      setRecent(false)
      await state.reload()
    } catch (e) {
      if (needsRecentSignIn(e)) setRecent(true)
      else toast.error(accountError(e, t, locale, f))
    }
  }

  async function addKey(ev: React.FormEvent) {
    ev.preventDefault()
    setAdding(true); setFormError(null)
    try {
      await addPasskey(name.trim())
      toast.success(t("settings.signIn.passkeyAdded"))
      setName(""); setRecent(false)
      await state.reload()
    } catch (e) {
      if (needsRecentSignIn(e)) setRecent(true)
      else if (!cancelled(e)) setFormError(accountError(e, t, locale, f))
    } finally { setAdding(false) }
  }

  return (
    <div className="flex flex-col gap-8">
      <FieldSet>
        <FieldLegend>{t("settings.signIn.title")}</FieldLegend>
        <FieldDescription>{t("settings.signIn.description")}</FieldDescription>
        {returned && (
          <Alert variant="destructive">
            <AlertTitle>{t("settings.signIn.linkFailed")}</AlertTitle>
            <AlertDescription>{returned}</AlertDescription>
          </Alert>
        )}
        {recent && (
          <Alert>
            <AlertTitle>{t("settings.signIn.recentTitle")}</AlertTitle>
            <AlertDescription>{t("settings.signIn.recentDescription")}</AlertDescription>
            <AlertAction>
              <Button size="xs" asChild><a href={signInHref(settingsPath("sign-in"))}>{t("settings.signIn.signAgain")}</a></Button>
            </AlertAction>
          </Alert>
        )}
        <ItemGroup className="gap-0">
          {methods.map((m, i) => {
            const Icon = METHOD_ICONS[m.kind] ?? UserRoundIcon
            const last = methods.length === 1
            return (
              <div key={`${m.kind}-${m.id}`} className="contents">
                {i > 0 && <ItemSeparator className="my-0" />}
                <Item className="px-0 py-2.5">
                  <ItemMedia variant="icon"><Icon /></ItemMedia>
                  <ItemContent>
                    <ItemTitle>{methodName(m)}</ItemTitle>
                    {m.label && <ItemDescription>{m.label}</ItemDescription>}
                    <ItemDescription className="text-xs">{t("settings.signIn.added", { date: f.date(m.created_at) })}</ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button variant="ghost" size="sm" disabled={last} title={last ? t("settings.signIn.lastMethod") : undefined} onClick={() => setRemoving(m)}>
                      <Trash2Icon data-icon="inline-start" />{t("settings.signIn.remove")}
                    </Button>
                  </ItemActions>
                </Item>
              </div>
            )
          })}
        </ItemGroup>
        {methods.length === 1 && <FieldDescription>{t("settings.signIn.lastMethod")}</FieldDescription>}
      </FieldSet>

      {linkable.length > 0 && (
        <FieldSet>
          <FieldLegend variant="label">{t("settings.signIn.linkTitle")}</FieldLegend>
          <FieldDescription>{t("settings.signIn.linkDescription")}</FieldDescription>
          <div className="flex flex-wrap gap-2">
            {linkable.map((p) => (
              <Button key={p} variant="outline" asChild>
                <a href={`${apiBase()}/v1/auth/login/${encodeURIComponent(p)}?link=true&return_to=${encodeURIComponent(settingsUrl("sign-in"))}`}>
                  <PlusIcon data-icon="inline-start" />{valueLabel(t, locale, "signInMethods", p) || p}
                </a>
              </Button>
            ))}
          </div>
        </FieldSet>
      )}

      <form onSubmit={addKey}>
        <FieldGroup>
          <FieldSet>
            <FieldLegend variant="label">{t("settings.signIn.passkeyTitle")}</FieldLegend>
            <FieldDescription>{t("settings.signIn.passkeyDescription")}</FieldDescription>
            <Field data-invalid={!!formError || undefined}>
              <FieldLabel htmlFor="passkey-name">{t("settings.signIn.passkeyName")}</FieldLabel>
              <div className="flex gap-2 max-sm:flex-col">
                <Input id="passkey-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t("settings.signIn.passkeyPlaceholder")} disabled={!passkeysSupported()} aria-invalid={!!formError || undefined} className="sm:max-w-xs" />
                <Button type="submit" variant="outline" disabled={adding || !passkeysSupported()}>
                  {adding ? <Spinner data-icon="inline-start" /> : <KeyRoundIcon data-icon="inline-start" />}
                  {t("settings.signIn.passkeyAdd")}
                </Button>
              </div>
              {formError && <FieldError>{formError}</FieldError>}
              {!passkeysSupported() && <FieldDescription>{t("settings.signIn.passkeyUnsupported")}</FieldDescription>}
            </Field>
          </FieldSet>
        </FieldGroup>
      </form>

      <ConfirmDialog
        open={!!removing} onOpenChange={(v) => !v && setRemoving(null)}
        title={t("settings.signIn.removeTitle", { method: removing ? methodName(removing) : "" })}
        description={t("settings.signIn.removeDescription")}
        action={t("settings.signIn.remove")}
        onConfirm={async () => { if (removing) await remove(removing) }}
      />
    </div>
  )
}
