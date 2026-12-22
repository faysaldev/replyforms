"use client"

import type { ReactNode } from "react"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

/** Pure frame: reads no URL or session data, so the layout's static shell always contains {children}. */
export function WorkspaceShell({ sidebar, title, actions, children }: { sidebar: ReactNode; title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <SidebarProvider>
      {sidebar}
      {/* Fixed-height inset: pages scroll inside it, the builder fills it. */}
      <SidebarInset className="h-svh overflow-hidden md:h-[calc(100svh-1rem)]">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
          {title}
          <div className="ml-auto flex items-center gap-1">{actions}</div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
