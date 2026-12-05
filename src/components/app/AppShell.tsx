/*
 * The frame of every page except the home page: sidebar (sidebar-07) + inset with a header (sidebar trigger,
 * breadcrumb, page actions). It carries the providers an island needs: language, session, settings dialog, tooltips,
 * toasts. Each page is ONE React island whose root is <AppShell>, e.g.
 *
 *   export function CorrectionsPage({ locale, ...data }: PageProps & {...}) {
 *     return <AppShell locale={locale} sidebarOpen={sidebarOpen} active="corrections" breadcrumb={[{ label: t(...) }]}>…</AppShell>
 *   }
 *
 * Because t() needs the provider, page content lives in a child component that calls useT().
 * `fill`: the content takes exactly the viewport height under the header and scrolls inside its own panes
 * (the fact-check workspace); otherwise the page scrolls normally.
 */
import * as React from "react"
import { AppSidebar } from "@/components/app-sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { I18nProvider, useT } from "@/i18n/react"
import { createT } from "@/i18n/index"
import type { Locale } from "@/i18n/config"
import { SessionProvider } from "@/components/app/session"
import { SettingsProvider } from "@/components/settings-dialog"
import { SecureSessionProvider } from "@/components/app/secure-session"

/* What every page island receives from its Astro page (layouts/App.astro passes them through). */
export interface PageProps { locale: Locale; sidebarOpen: boolean }

/** A breadcrumb step: `key` is an i18n key (translated here), `label` a literal (e.g. a claim). */
export interface Crumb { key?: string; label?: string; href?: string }

export function AppShell({
  locale, sidebarOpen, active, breadcrumb, actions, fill = false, children,
}: PageProps & { active?: string; breadcrumb: Crumb[]; actions?: React.ReactNode; fill?: boolean; children: React.ReactNode }) {
  const t = React.useMemo(() => createT(locale), [locale])
  const text = (c: Crumb) => c.label ?? (c.key ? t(c.key) : "")
  return (
    <I18nProvider locale={locale}>
      <SessionProvider>
        <TooltipProvider>
          <SecureSessionProvider>
          <SettingsProvider>
            <SidebarProvider defaultOpen={sidebarOpen} className={cn(fill && "h-dvh overflow-hidden")}>
              <SkipLink />
              <AppSidebar active={active} />
              <SidebarInset className={cn(fill && "min-h-0 overflow-hidden")}>
                <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
                  <SidebarTrigger className="-ml-1" />
                  <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-center" />
                  <Breadcrumb className="min-w-0 flex-1">
                    <BreadcrumbList className="flex-nowrap">
                      {breadcrumb.map((c, i) => {
                        const last = i === breadcrumb.length - 1
                        return (
                          <React.Fragment key={i}>
                            {i > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                            <BreadcrumbItem className={cn(!last && "hidden md:inline-flex", "min-w-0")}>
                              {last || !c.href ? <BreadcrumbPage className="truncate">{text(c)}</BreadcrumbPage> : <BreadcrumbLink href={c.href}>{text(c)}</BreadcrumbLink>}
                            </BreadcrumbItem>
                          </React.Fragment>
                        )
                      })}
                    </BreadcrumbList>
                  </Breadcrumb>
                  {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
                </header>
                <main id="main" className={cn("flex flex-1 flex-col", fill && "min-h-0")}>{children}</main>
              </SidebarInset>
            </SidebarProvider>
            <Toaster />
          </SettingsProvider>
          </SecureSessionProvider>
        </TooltipProvider>
      </SessionProvider>
    </I18nProvider>
  )
}

function SkipLink() {
  const t = useT()
  return <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground">{t("common.skipToContent")}</a>
}

/* Standard page body for non-workspace pages: one gutter per breakpoint, content width capped for reading. */
export function PageBody({ className, wide = false, ...props }: React.ComponentProps<"div"> & { wide?: boolean }) {
  return <div className={cn("mx-auto flex w-full flex-col gap-8 px-4 py-6 md:px-6 md:py-8 lg:px-8", wide ? "max-w-7xl" : "max-w-4xl", className)} {...props} />
}

/* Page heading: title + one optional sentence, start-aligned. Actions sit at the end on wide screens. */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="max-w-prose text-sm text-muted-foreground text-pretty">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
