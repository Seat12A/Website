/*
 * "Has this post been checked?" Starts from a post, not from a fact-check: GET /v1/content/{platform}/{id}/verdict (the
 * same route as the extension) and GET /v1/factcheck/status. Verified: the verdicts in force and a link to the
 * fact-check. In progress or unverified: what it means and a button to ask for one.
 */
import { SearchIcon } from "lucide-react"
import { AppShell, PageBody, PageHeader, type PageProps } from "@/components/app/AppShell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { VerdictBadge } from "@/components/cases/verdict-badge"
import { PostEmbed } from "@/components/cases/post-embed"
import { Sources } from "@/components/cases/sources"
import { useI18n } from "@/i18n/react"
import { quote, safeUrl, valueLabel } from "@/lib/format"

interface Claim {
  text: string; veracity: string | null; context_need: string | null; context_types: string[]; validated_at: string | null
  note: { text: string; machine_translated: boolean; links: string[] } | null
  inherited: { rule: string; origin_url: string | null } | null
}
type Props = PageProps & {
  platform: string; id: string; known: boolean; failed: boolean; claims: Claim[]; postUrl: string | null
  state: "verified" | "in_progress" | "older" | "unverified"; caseId: string | null
}

export function PostPage(props: Props) {
  return (
    <AppShell locale={props.locale} sidebarOpen={props.sidebarOpen} active="fact-checks"
      breadcrumb={[{ key: "nav.factChecks", href: "/fact-checks" }, { key: "cases.post.title" }]}>
      <Post {...props} />
    </AppShell>
  )
}

function Post({ platform, id, known, failed, claims, postUrl, state, caseId }: Props) {
  const { t, f, locale } = useI18n()
  const heading = failed ? t("cases.post.failed")
    : claims.length ? t("cases.post.verified", { count: claims.length })
    : !known ? t("cases.post.unknown")
    : state === "in_progress" ? t("cases.post.inProgress")
    : state === "older" ? t("cases.post.older") : t("cases.post.unverified")
  const body = failed ? t("cases.post.failedBody")
    : claims.length ? null
    : !known ? t("cases.post.unknownBody")
    : state === "in_progress" ? t("cases.post.inProgressBody")
    : state === "older" ? t("cases.post.olderBody") : t("cases.post.unverifiedBody")
  const canAsk = known && platform === "x" && claims.length === 0 && !failed && state !== "older"
  return (
    <PageBody wide className="max-w-4xl">
      <PageHeader title={heading} description={body ?? undefined}
        actions={<>
          {caseId && <Button asChild><a href={`/fact-checks/${caseId}`}>{t("cases.post.seeFactCheck")}</a></Button>}
          {canAsk && <Button asChild><a href={`/demander?post=${id}`}>{state === "in_progress" ? t("cases.post.addRequest") : t("cases.post.request")}</a></Button>}
        </>} />

      {failed && (
        <Alert variant="destructive"><AlertTitle>{t("cases.post.failed")}</AlertTitle><AlertDescription>{t("cases.post.failedBody")}</AlertDescription></Alert>
      )}

      {claims.map((c, i) => {
        const links = (c.note?.links ?? []).map(safeUrl).filter((x): x is string => !!x)
        const origin = safeUrl(c.inherited?.origin_url)
        return (
          <Card key={i}>
            <CardHeader><CardTitle className="text-xl leading-snug text-balance">{quote(locale, c.text)}</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-muted/60 px-4 py-4">
                <VerdictBadge veracity={c.veracity} size="lg" />
                {c.context_need && c.context_need !== "none" && <span className="text-sm font-medium">{valueLabel(t, locale, "contextNeed", c.context_need)}</span>}
                {c.validated_at && <span className="text-sm text-muted-foreground">{t("cases.detail.validatedOn", { date: f.date(c.validated_at) })}</span>}
              </div>
              {c.note?.text && <p className="text-[15px] leading-7 text-pretty">{c.note.text}</p>}
              {c.note?.machine_translated && <p className="text-xs text-muted-foreground">{t("cases.detail.machineTitle")}</p>}
              {c.inherited && (
                <p className="text-sm text-muted-foreground">
                  {c.inherited.rule === "band" ? t("cases.post.inheritedBand") : t("cases.post.inheritedSame")}{" "}
                  {origin && <a className="font-medium text-primary underline-offset-4 hover:underline" href={origin} target="_blank" rel="noopener noreferrer">{t("cases.post.seeOrigin")}</a>}
                </p>
              )}
              {c.context_types.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label={t("cases.detail.missing")}>
                  {c.context_types.map((x) => <li key={x}><Badge variant="secondary" className="h-6 px-2.5 text-[13px] font-normal">{valueLabel(t, locale, "contextTypes", x)}</Badge></li>)}
                </ul>
              )}
              {links.length > 0 && <Sources links={links} />}
            </CardContent>
          </Card>
        )
      })}

      {postUrl && (
        <Card>
          <CardHeader><CardTitle className="text-base">{t("cases.post.postTitle")}</CardTitle></CardHeader>
          <CardContent><PostEmbed url={postUrl} platform={platform} externalId={id} /></CardContent>
        </Card>
      )}

      {(!known || claims.length === 0) && (
        <form method="get" action="/fact-checks" role="search" className="flex gap-2 max-sm:flex-col">
          <label htmlFor="q" className="sr-only">{t("cases.post.searchLabel")}</label>
          <InputGroup className="h-10 flex-1">
            <InputGroupAddon><SearchIcon /></InputGroupAddon>
            <InputGroupInput id="q" name="q" type="search" maxLength={2000} autoComplete="off" spellCheck={false} placeholder={t("cases.post.searchLabel")} />
          </InputGroup>
          <Button type="submit" size="lg">{t("cases.post.search")}</Button>
        </form>
      )}
    </PageBody>
  )
}
