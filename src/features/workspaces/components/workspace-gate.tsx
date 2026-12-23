"use client"

import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { usePathname } from "next/navigation"
import { useEffect, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { endSession } from "@/features/auth/session"
import type { Me } from "@/features/users/api"
import { SESSION_OVER } from "@/lib/api/client"
import { queryKeys } from "@/lib/query-keys"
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

  // Signed out elsewhere: ask who is here once more instead of showing the last account's pages.
  const qc = useQueryClient()
  useEffect(() => {
    const check = () => {
      if (qc.getQueryData<Me | null>(queryKeys.me) && !qc.isFetching({ queryKey: queryKeys.me })) void qc.refetchQueries({ queryKey: queryKeys.me })
    }
    window.addEventListener(SESSION_OVER, check)
    return () => window.removeEventListener(SESSION_OVER, check)
  }, [qc])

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
