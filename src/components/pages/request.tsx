/*
 * Ask for a fact-check (/demander). From an X link: the post's state first (GET /v1/factcheck/status, public), then,
 * for a signed-in person, "me too" on a post already being checked (POST /v1/cases/{id}/requests) or a new request
 * (POST /v1/cases {kind: "fact_check", x_post_id, reason}). A request joins the team's single queue (docs/tower/cases.md);
 * it uses the cases.create quota (docs/tower/quotas.md), shown here.
 */
import * as React from "react"
import { CheckIcon, LinkIcon, SendIcon, UserRoundIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { useSession } from "@/components/app/session"
import { useSettings } from "@/components/settings-dialog"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/i18n/react"
import { call, signInHref } from "@/lib/tower-browser"
import { accountError } from "@/lib/account-errors"
import { xPostId } from "@/lib/format"

interface Status { status: "unverified" | "in_progress" | "verified"; case: string | null; veracity: string | null }
interface Quota { quota: string; limit: number; used: number; remaining: number; resets_at: string }

export function RequestPage(props: PageProps & { initial: string }) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="request" breadcrumb={[{ key: "nav.request" }]}>
      <Request initial={props.initial} />
    </AppShell>
  )
}

const postIdOf = (value: string) => xPostId(value) ?? (/^\d{1,20}$/.test(value.trim()) ? value.trim() : null)

function Request({ initial }: { initial: string }) {
  const { t, f, locale } = useI18n()
  const { status: auth, me, can, refresh } = useSession()
  const { openSettings } = useSettings()
  const [link, setLink] = React.useState(initial)
  const [state, setState] = React.useState<"idle" | "loading" | "ready" | "failed">("idle")
  const [result, setResult] = React.useState<Status | null>(null)
  const [reason, setReason] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [done, setDone] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [quota, setQuota] = React.useState<Quota | null>(null)

  const post = postIdOf(link)
  const invalid = link.trim() !== "" && !post

  /* live lookup: a moment after the last keystroke */
  React.useEffect(() => {
    setDone(false); setError(null); setResult(null)
    if (!post) { setState("idle"); return }
    setState("loading")
    let current = true
    const timer = window.setTimeout(async () => {
      try {
        const r = await call<Status>("GET", `/v1/factcheck/status?platform=x&external_id=${post}`)
        if (!current) return
        setResult(r); setState("ready")
        history.replaceState(null, "", `/demander?post=${post}`)
      } catch (e) {
        if (!current) return
        setError(accountError(e, t, locale, f)); setState("failed")
      }
    }, 350)
    return () => { current = false; window.clearTimeout(timer) }
  }, [post, t, locale, f])

  const loadQuota = React.useCallback(async () => {
    try { setQuota((await call<{ items: Quota[] }>("GET", "/v1/me/quotas")).items.find((q) => q.quota === "cases.create") ?? null) } catch { setQuota(null) }
  }, [])
  React.useEffect(() => { if (me) loadQuota() }, [me, loadQuota])

  async function submit() {
    if (!post || !result) return
    setBusy(true); setError(null)
    try {
      if (result.status === "in_progress" && result.case) await call("POST", `/v1/cases/${result.case}/requests`)
      else await call("POST", "/v1/cases", { kind: "fact_check", x_post_id: post, ...(reason.trim() ? { reason: reason.trim() } : {}) })
      setDone(true)
      await loadQuota()
    } catch (e) { setError(accountError(e, t, locale, f)) }
    finally { setBusy(false) }
  }

  const out = quota !== null && quota.limit >= 0 && quota.remaining <= 0
  const back = post ? `/demander?post=${post}` : "/demander"

  return (
    <PageBody className="max-w-2xl">
      <PageHeader title={t("account.request.title")} description={t("account.request.description")} />
      <FieldGroup>
        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor="post-link">{t("account.request.linkLabel")}</FieldLabel>
          <InputGroup>
            <InputGroupAddon><LinkIcon /></InputGroupAddon>
            <InputGroupInput id="post-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder={t("account.request.linkPlaceholder")}
              autoComplete="off" spellCheck={false} maxLength={300} aria-invalid={invalid || undefined} />
            {state === "loading" && <InputGroupAddon align="inline-end"><Spinner /></InputGroupAddon>}
          </InputGroup>
          {invalid ? <FieldError>{t("account.request.notALink")}</FieldError> : <FieldDescription>{t("account.request.linkHelp")}</FieldDescription>}
        </Field>
      </FieldGroup>

      {state === "loading" && <Skeleton className="h-24 w-full" aria-label={t("account.request.checking")} />}

      {state === "failed" && error && (
        <Alert variant="destructive"><AlertTitle>{t("account.request.failed")}</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
      )}

      {state === "ready" && result?.status === "verified" && (
        <Alert>
          <CheckIcon />
          <AlertTitle className="flex flex-wrap items-center gap-2">{t("account.request.verifiedTitle")}<VerdictBadge veracity={result.veracity} /></AlertTitle>
          <AlertDescription>
            <p>{t("account.request.verifiedDescription")}</p>
            <Button size="sm" className="mt-3" asChild>
              <a href={result.case ? `/fact-checks/${result.case}` : `/post/x/${post}`}>{t("account.request.openFactCheck")}</a>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {state === "ready" && result && result.status !== "verified" && (
        done ? (
          <Alert>
            <CheckIcon />
            <AlertTitle>{t("account.request.doneTitle")}</AlertTitle>
            <AlertDescription>
              <p>{t("account.request.doneDescription")}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => { setLink(""); setReason("") }}>{t("account.request.another")}</Button>
            </AlertDescription>
          </Alert>
        ) : auth === "loading" ? (
          <Skeleton className="h-24 w-full" />
        ) : !me ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon"><UserRoundIcon /></EmptyMedia>
              <EmptyTitle>{t("account.request.signInTitle")}</EmptyTitle>
              <EmptyDescription>{t("account.request.signInDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent><Button asChild><a href={signInHref(back)}>{t("account.request.signIn")}</a></Button></EmptyContent>
          </Empty>
        ) : !can("cases:create") ? (
          <Alert>
            <AlertTitle>{t("account.request.cannot")}</AlertTitle>
            <AlertDescription>
              <p>{t("account.request.cannotDescription")}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => openSettings("profile")}>{t("nav.profile")}</Button>
            </AlertDescription>
          </Alert>
        ) : (
          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-semibold">{result.status === "in_progress" ? t("account.request.progressTitle") : t("account.request.unverifiedTitle")}</h2>
              <p className="max-w-prose text-sm text-muted-foreground text-pretty">
                {result.status === "in_progress" ? t("account.request.progressDescription") : t("account.request.unverifiedDescription")}
              </p>
            </div>
            {(result.status === "unverified" || !result.case) && (
              <Field>
                <FieldLabel htmlFor="reason">{t("account.request.reasonLabel")}</FieldLabel>
                <Textarea id="reason" value={reason} maxLength={1000} rows={3} onChange={(e) => setReason(e.target.value)} placeholder={t("account.request.reasonPlaceholder")} />
                <FieldDescription>{t("account.request.reasonHelp")}</FieldDescription>
              </Field>
            )}
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button onClick={submit} disabled={busy || out}>
                {busy ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}
                {result.status === "in_progress" ? t("account.request.meToo") : t("account.request.ask")}
              </Button>
              {quota && quota.limit >= 0 && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {t("account.request.remaining", { count: quota.remaining })}
                  {out && <> {t("account.request.remainingReset", { when: f.relative(quota.resets_at) })}</>}
                </p>
              )}
            </div>
          </section>
        )
      )}
    </PageBody>
  )
}
