/*
 * The settings of a signed-in person, from the shadcn block sidebar-13 (a dialog with its own sidebar). Opened from the
 * account menu (nav-user.tsx) or with ?parametres=<section> in any address. On phones the section list becomes a Select.
 * Each section is a component in src/components/settings/ (SECTIONS below).
 */
import * as React from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { ActivityIcon, GaugeIcon, GlobeIcon, KeyRoundIcon, LaptopIcon, PaintbrushIcon, ShieldCheckIcon, UserRoundIcon, type LucideIcon } from "lucide-react"
import { useT } from "@/i18n/react"
import { useSession } from "@/components/app/session"
import { AppearanceSettings } from "@/components/settings/appearance"
import { LanguageSettings } from "@/components/settings/language"
import { ProfileSettings } from "@/components/settings/profile"
import { SignInSettings } from "@/components/settings/sign-in"
import { SecuritySettings } from "@/components/settings/security"
import { SessionsSettings } from "@/components/settings/sessions"
import { QuotasSettings } from "@/components/settings/quotas"
import { ActivitySettings } from "@/components/settings/activity"

export type SettingsSection = "profile" | "appearance" | "language" | "sign-in" | "security" | "sessions" | "quotas" | "activity"

const SECTIONS: { id: SettingsSection; icon: LucideIcon; Component: React.ComponentType }[] = [
  { id: "profile", icon: UserRoundIcon, Component: ProfileSettings },
  { id: "appearance", icon: PaintbrushIcon, Component: AppearanceSettings },
  { id: "language", icon: GlobeIcon, Component: LanguageSettings },
  { id: "sign-in", icon: KeyRoundIcon, Component: SignInSettings },
  { id: "security", icon: ShieldCheckIcon, Component: SecuritySettings },
  { id: "sessions", icon: LaptopIcon, Component: SessionsSettings },
  { id: "quotas", icon: GaugeIcon, Component: QuotasSettings },
  { id: "activity", icon: ActivityIcon, Component: ActivitySettings },
]
const isSection = (v: unknown): v is SettingsSection => SECTIONS.some((s) => s.id === v)

const Ctx = React.createContext<{ openSettings: (section?: SettingsSection) => void }>({ openSettings: () => {} })
export const useSettings = () => React.useContext(Ctx)

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const t = useT()
  const { me } = useSession()
  const [open, setOpen] = React.useState(false)
  const [section, setSection] = React.useState<SettingsSection>("profile")

  React.useEffect(() => {
    const s = new URLSearchParams(location.search).get("parametres")
    if (s !== null) { setSection(isSection(s) ? s : "profile"); setOpen(true) }
  }, [])
  const onOpenChange = (v: boolean) => {
    setOpen(v)
    if (!v && new URLSearchParams(location.search).has("parametres")) {
      const url = new URL(location.href); url.searchParams.delete("parametres"); history.replaceState(null, "", url)
    }
  }
  const openSettings = React.useCallback((s?: SettingsSection) => { if (s) setSection(s); setOpen(true) }, [])
  const current = SECTIONS.find((s) => s.id === section)!

  return (
    <Ctx.Provider value={{ openSettings }}>
      {children}
      <Dialog open={open && !!me} onOpenChange={onOpenChange}>
        <DialogContent className="overflow-hidden p-0 md:max-h-[640px] md:max-w-[760px] lg:max-w-[880px]">
          <DialogTitle className="sr-only">{t("settings.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("settings.description")}</DialogDescription>
          <SidebarProvider className="min-h-0 items-start">
            <Sidebar collapsible="none" className="hidden md:flex">
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {SECTIONS.map((item) => (
                        <SidebarMenuItem key={item.id}>
                          <SidebarMenuButton isActive={item.id === section} onClick={() => setSection(item.id)}>
                            <item.icon />
                            <span>{t(`settings.sections.${item.id}`)}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>
            <main className="flex h-[min(620px,85dvh)] flex-1 flex-col overflow-hidden">
              <header className="flex h-16 shrink-0 items-center gap-2 px-4">
                <Breadcrumb className="hidden md:block">
                  <BreadcrumbList>
                    <BreadcrumbItem>{t("settings.title")}</BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{t(`settings.sections.${section}`)}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
                <Select value={section} onValueChange={(v) => setSection(v as SettingsSection)}>
                  <SelectTrigger className="md:hidden" aria-label={t("settings.title")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {SECTIONS.map((s) => <SelectItem key={s.id} value={s.id}>{t(`settings.sections.${s.id}`)}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </header>
              <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4 pt-0">
                <current.Component />
              </div>
            </main>
          </SidebarProvider>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  )
}
