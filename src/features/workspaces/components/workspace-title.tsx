"use client"

import { LogoMark } from "@/components/app/logo"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspaceState } from "../context"

export function WorkspaceTitle() {
  const state = useWorkspaceState()
  if (state.status !== "ready") return <Skeleton className="h-4 w-40" />
  return (
    <>
      <LogoMark className="size-6 md:hidden" />
      <span className="truncate text-sm font-medium">{state.value.workspace.name}</span>
    </>
  )
}
