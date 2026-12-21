"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { endSession } from "@/features/auth/session"
import { lastWorkspace } from "@/lib/navigation"
import { WorkspaceContext, useWorkspaceState } from "../context"
import { PageSkeleton } from "./skeletons"

/**
 * Page-level guard: layouts must always render {children} (Next.js instant navigation),
 * so "is the session valid and does this workspace exist?" is decided here, per page.
 */
export function WorkspaceGate({ children }: { children: ReactNode }) {
  const state = useWorkspaceState()
  const pathname = usePathname()
  const readySlug = state.status === "ready" ? state.value.workspace.slug : null

  useEffect(() => {
    if (state.status === "signed-out") void endSession(pathname)
  }, [state.status, pathname])

  useEffect(() => {
    if (readySlug) lastWorkspace.set(readySlug)
  }, [readySlug])

  switch (state.status) {
    case "ready":
      return <WorkspaceContext.Provider value={state.value}>{children}</WorkspaceContext.Provider>
    case "loading":
    case "signed-out":
      return <PageSkeleton />
    case "error":
      return (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="font-medium">We couldn&apos;t load this workspace.</p>
          <Button variant="outline" onClick={state.retry}>
            Try again
          </Button>
        </div>
      )
    case "not-found":
      return (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-lg font-semibold">Workspace not found</p>
          <p className="max-w-sm text-sm text-muted-foreground">It may have been deleted or renamed, or you no longer have access.</p>
          <Button asChild>
            <Link href="/">Go to my workspaces</Link>
          </Button>
        </div>
      )
  }
}
