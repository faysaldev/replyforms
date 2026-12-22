"use client"

import { useParams } from "next/navigation"
import { useMemo, type ReactNode } from "react"
import { useWorkspace, WorkspaceContext } from "@/features/workspaces/context"
import { hasRole } from "@/features/workspaces/roles"
import { useForm } from "../api"

/** On a form's own pages, `can()` follows the person's role on that form, which may differ from the workspace's. */
export function FormRoleScope({ children }: { children: ReactNode }) {
  const { formId } = useParams<{ formId: string }>()
  const workspace = useWorkspace()
  const role = useForm(formId).data?.role
  const value = useMemo(() => (role ? { ...workspace, can: (r: typeof role) => hasRole(role, r) } : workspace), [workspace, role])
  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
