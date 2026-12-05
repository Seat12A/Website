/*
 * The site's sidebar, from the shadcn block sidebar-07 (collapsible to icons). Same for everyone: entries a person may
 * not use are absent (src/lib/nav.ts). Header: the Seat 12A mark; footer: the account menu, or "Se connecter".
 */
import * as React from "react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useT } from "@/i18n/react"
import { visibleNav } from "@/lib/nav"
import { useSession } from "@/components/app/session"

export function AppSidebar({ active, ...props }: React.ComponentProps<typeof Sidebar> & { active?: string }) {
  const t = useT()
  const { has } = useSession()
  const groups = visibleNav(has)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Seat 12A">
              <a href="/">
                <img src="/favicon.svg" alt="" className="size-8 shrink-0 rounded-lg" />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Seat 12A</span>
                  <span className="truncate text-xs text-muted-foreground">{t("nav.tagline")}</span>
                </div>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <NavMain key={group.id} label={t(group.label)} active={active} items={group.items.map((i) => ({ ...i, title: t(i.label) }))} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
