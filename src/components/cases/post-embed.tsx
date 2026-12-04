/*
 * The verified post. Tower never gives its text or its author: the page shows it through the platform's own embed.
 * For X, widgets.js (from X, which may set cookies, said under the post) is loaded once, on demand, when a post is
 * shown; until it answers, or if it is blocked, there is a plain link. Other platforms: a link.
 */
import * as React from "react"
import { ExternalLinkIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/i18n/react"
import { safeUrl } from "@/lib/format"

interface Twttr { widgets: { createTweet: (id: string, el: HTMLElement, opts: Record<string, unknown>) => Promise<HTMLElement | undefined> } }
declare global { interface Window { twttr?: Twttr } }

let widgets: Promise<Twttr> | null = null
function loadWidgets(): Promise<Twttr> {
  widgets ??= new Promise<Twttr>((resolve, reject) => {
    if (window.twttr?.widgets) return resolve(window.twttr)
    const s = document.createElement("script")
    s.src = "https://platform.twitter.com/widgets.js"
    s.async = true
    s.onload = () => (window.twttr?.widgets ? resolve(window.twttr) : reject(new Error("widgets")))
    s.onerror = () => reject(new Error("widgets"))
    document.head.append(s)
    setTimeout(() => reject(new Error("timeout")), 10_000)
  }).catch((e) => { widgets = null; throw e })
  return widgets
}

export function PostEmbed({ url, platform, externalId }: { url: string | null | undefined; platform?: string | null; externalId?: string | null }) {
  const { t, locale } = useI18n()
  const link = safeUrl(url)
  const xId = platform === "x" && /^\d{1,20}$/.test(externalId ?? "") ? externalId! : null
  const host = React.useRef<HTMLDivElement>(null)
  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading")

  React.useEffect(() => {
    if (!xId) return
    let alive = true
    setState("loading")
    loadWidgets()
      .then((tw) => {
        if (!alive || !host.current) return
        host.current.replaceChildren()
        const theme = document.documentElement.classList.contains("dark") ? "dark" : "light"
        return tw.widgets.createTweet(xId, host.current, { theme, dnt: true, lang: locale, conversation: "none", align: "center" })
          .then((el) => { if (alive) setState(el ? "ready" : "failed") })
      })
      .catch(() => { if (alive) setState("failed") })
    return () => { alive = false; host.current?.replaceChildren() }
  }, [xId, locale])

  if (!link) return null
  const name = platform ? t(`values.platforms.${platform}`) : ""
  return (
    <div className="flex flex-col gap-3">
      {xId ? (
        <>
          <div ref={host} className="empty:hidden" />
          {state === "loading" && <Skeleton className="h-40 w-full" />}
          {state === "failed" && <p className="text-sm text-muted-foreground">{t("cases.detail.postFailed")}</p>}
          <p className="text-xs text-muted-foreground text-pretty">{t("cases.detail.postCookies")}</p>
        </>
      ) : null}
      <Button variant="outline" size="sm" className="w-fit" asChild>
        <a href={link} target="_blank" rel="noopener noreferrer">
          {t("cases.detail.openPost", { platform: name || t("cases.detail.platformFallback") })}
          <ExternalLinkIcon data-icon="inline-end" />
        </a>
      </Button>
    </div>
  )
}
