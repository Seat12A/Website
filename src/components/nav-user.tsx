import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { ChevronsUpDownIcon, LogInIcon, LogOutIcon, Settings2Icon, ShieldCheckIcon, UserRoundIcon } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { useT } from "@/i18n/react"
import { initials, useSession } from "@/components/app/session"
import { useSettings } from "@/components/settings-dialog"
import { signInHref } from "@/lib/tower-browser"

/* sidebar-07's NavUser: the account menu once signed in, a sign-in entry for visitors. */
export function NavUser() {
  const { isMobile } = useSidebar()
  const t = useT()
  const { status, me, session, signOut } = useSession()
  const { openSettings } = useSettings()

  // a fixed-size placeholder: SidebarMenuSkeleton picks a random width, which differs between server and browser
  if (status === "loading") return <SidebarMenu><SidebarMenuItem><Skeleton className="h-12 w-full rounded-lg" /></SidebarMenuItem></SidebarMenu>

  if (!me) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton asChild tooltip={t("nav.signIn")}>
            <a href={typeof location === "undefined" ? "/connexion" : signInHref()}>
              <LogInIcon />
              <span>{t("nav.signIn")}</span>
            </a>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  const name = me.display_name || t("nav.account")
  const role = [...me.roles].sort((a, b) => b.position - a.position).find((r) => r.kind === "custom")?.name
  const subtitle = me.is_owner ? t("nav.owner") : role ?? t("nav.member")

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">{initials(me.display_name)}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{name}</span>
                <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
              </div>
              <ChevronsUpDownIcon className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="size-8 rounded-lg">
                  <AvatarFallback className="rounded-lg">{initials(me.display_name)}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => openSettings("profile")}>
                <UserRoundIcon />
                {t("nav.profile")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openSettings("security")}>
                <ShieldCheckIcon />
                {session?.secure ? t("nav.secureOn") : t("nav.security")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openSettings()}>
                <Settings2Icon />
                {t("nav.settings")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => signOut()}>
              <LogOutIcon />
              {t("nav.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
