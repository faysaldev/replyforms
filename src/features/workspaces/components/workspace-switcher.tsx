"use client"

import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { LogoMark } from "@/components/app/logo"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { workspacePath } from "@/lib/navigation"
import { useWorkspace } from "../context"
import { ROLE_LABEL } from "../roles"
import { CreateWorkspaceDialog } from "./create-workspace-dialog"

const PLAN_LABEL = { FREE: "Free plan", PRO: "Pro plan", BUSINESS: "Business plan" } as const

export function WorkspaceSwitcher() {
  const { workspace, workspaces } = useWorkspace()
  const { isMobile } = useSidebar()
  const [creating, setCreating] = useState(false)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent" aria-label={`Workspace: ${workspace.name}, ${PLAN_LABEL[workspace.plan]}`}>
              <LogoMark />
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold">{workspace.name}</span>
                <span className="truncate text-xs text-muted-foreground">{PLAN_LABEL[workspace.plan]}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width) min-w-60" align="start" side={isMobile ? "bottom" : "right"}>
            <DropdownMenuLabel className="text-xs text-muted-foreground">Workspaces</DropdownMenuLabel>
            {workspaces.map((w) => (
              <DropdownMenuItem key={w.id} asChild>
                <Link href={workspacePath(w.slug)} className="gap-2" aria-label={`${w.name}, ${ROLE_LABEL[w.role]}`} aria-current={w.id === workspace.id || undefined}>
                  <LogoMark className="size-6 text-xs" />
                  <span className="flex-1 truncate">{w.name}</span>
                  <span className="text-xs text-muted-foreground">{ROLE_LABEL[w.role]}</span>
                  {w.id === workspace.id && <CheckIcon className="size-4" />}
                </Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setCreating(true)}>
              <PlusIcon />
              Create workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CreateWorkspaceDialog open={creating} onOpenChange={setCreating} />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
