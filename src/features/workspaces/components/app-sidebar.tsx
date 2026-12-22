"use client"

import {
  BellIcon,
  BotIcon,
  ContactIcon,
  FileTextIcon,
  HomeIcon,
  LayoutTemplateIcon,
  ListTodoIcon,
  SettingsIcon,
  StampIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useUnread } from "@/features/notifications/api"
import { workspacePath } from "@/lib/navigation"
import { WorkspaceContext, useWorkspace, useWorkspaceState } from "../context"
import { NavUser } from "./nav-user"
import { SidebarSkeleton } from "./skeletons"
import { WorkspaceSwitcher } from "./workspace-switcher"

interface NavItem {
  label: string
  icon: LucideIcon
  /** Relative to /w/[slug]. */
  href: string
  /** Extra query that must match for the item to be active. */
  tab?: string
  /** Also active on nested routes (e.g. the builder under /forms). */
  prefix?: boolean
  /** Shows how many notifications are unread. */
  unread?: boolean
}

const NAV: { label?: string; items: NavItem[] }[] = [
  {
    items: [
      { label: "Home", icon: HomeIcon, href: "" },
      { label: "Notifications", icon: BellIcon, href: "/notifications", unread: true },
      { label: "Tasks", icon: ListTodoIcon, href: "/tasks" },
      { label: "Approvals", icon: StampIcon, href: "/approvals" },
    ],
  },
  {
    label: "Workflow",
    items: [
      { label: "Forms", icon: FileTextIcon, href: "/forms", prefix: true },
      { label: "Templates", icon: LayoutTemplateIcon, href: "/templates" },
      { label: "Automations", icon: BotIcon, href: "/automations" },
    ],
  },
  { label: "Contacts", items: [{ label: "Leads", icon: ContactIcon, href: "/leads" }] },
  {
    label: "Workspace",
    items: [
      { label: "Members", icon: UsersIcon, href: "/settings", tab: "members" },
      { label: "Settings", icon: SettingsIcon, href: "/settings", tab: "general" },
    ],
  },
]

/** Sidebar for /w/[workspace]; shows a skeleton until the workspace is resolved. */
export function AppSidebar() {
  const state = useWorkspaceState()
  if (state.status !== "ready") return <SidebarSkeleton />
  return (
    <WorkspaceContext.Provider value={state.value}>
      <ReadySidebar />
    </WorkspaceContext.Provider>
  )
}

function ReadySidebar() {
  const { workspace } = useWorkspace()
  const unread = useUnread().data ?? 0
  const pathname = usePathname()
  const tab = useSearchParams().get("tab") ?? "general"

  const isActive = (item: NavItem) => {
    const target = workspacePath(workspace.slug, item.href)
    if (item.prefix) return pathname === target || pathname.startsWith(`${target}/`)
    return pathname === target && (item.tab === undefined || item.tab === tab)
  }

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {NAV.map((group, i) => (
          <SidebarGroup key={group.label ?? i}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.label}>
                    {item.unread && unread > 0 && <SidebarMenuBadge className="top-1/2! -translate-y-1/2">{unread > 99 ? "99+" : unread}</SidebarMenuBadge>}
                                          <SidebarMenuButton asChild isActive={isActive(item)} tooltip={item.label}>
                        <Link href={workspacePath(workspace.slug, item.href) + (item.tab ? `?tab=${item.tab}` : "")}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
