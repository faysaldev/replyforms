"use client"

import { useParams } from "next/navigation"
import { createContext, useContext, useMemo } from "react"
import { useMe, type User } from "@/features/users/api"
import type { Workspace } from "./api"
import { hasRole, type Role } from "./roles"

export interface WorkspaceContextValue {
  user: User
  workspace: Workspace
  workspaces: Workspace[]
  /** UI permission hint; the API enforces the real rule. */
  can: (role: Role) => boolean
}

export type WorkspaceState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; retry: () => void }
  | { status: "not-found" }
  | { status: "ready"; value: WorkspaceContextValue }

/**
 * Resolves /w/[workspace] against the signed-in user. Reads URL data, so every
 * caller must sit inside a <Suspense> boundary (sidebar, header title, page gate).
 * All callers share the single cached `me` query.
 */
export function useWorkspaceState(): WorkspaceState {
  const { workspace: slug } = useParams<{ workspace: string }>()
  const { data, isError, refetch } = useMe()

  return useMemo<WorkspaceState>(() => {
    if (isError) return { status: "error", retry: () => void refetch() }
    if (data === undefined) return { status: "loading" }
    if (data === null) return { status: "signed-out" }
    const workspace = data.workspaces.find((w) => w.slug === slug)
    if (!workspace) return { status: "not-found" }
    return {
      status: "ready",
      value: { user: data.user, workspace, workspaces: data.workspaces, can: (role) => hasRole(workspace.role, role) },
    }
  }, [data, isError, refetch, slug])
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

/** For components rendered inside <WorkspaceGate> or the ready sidebar. */
export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error("useWorkspace() must be used inside <WorkspaceGate> or the workspace sidebar")
  return value
}
