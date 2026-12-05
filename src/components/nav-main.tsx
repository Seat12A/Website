import type { LucideIcon } from "lucide-react"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

/* One group of the sidebar (sidebar-07's NavMain, flat: every entry is a page). */
export function NavMain({
  label,
  items,
  active,
}: {
  label: string
  active?: string
  items: { id: string; title: string; href: string; icon: LucideIcon }[]
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.id}>
            <SidebarMenuButton asChild tooltip={item.title} isActive={item.id === active}>
              <a href={item.href} aria-current={item.id === active ? "page" : undefined}>
                <item.icon />
                <span>{item.title}</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
