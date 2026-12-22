"use client"

import { FileQuestion } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useMemo, type ReactNode } from "react"
import { EmptyState } from "@/components/app/empty-state"
import { Button } from "@/components/ui/button"
import { useWorkspace, WorkspaceContext } from "@/features/workspaces/context"
import { hasRole } from "@/features/workspaces/roles"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useForm } from "../api"

/**
 * Every page about one form. `can()` follows the person's role on that form, which may differ from the
 * workspace's, and a form that can't be opened gets one clear screen instead of a broken page.
 */
export function FormRoleScope({ children }: { children: ReactNode }) {
  const { formId } = useParams<{ formId: string }>()
  const context = useWorkspace()
  const { data: form, error, refetch, isFetching } = useForm(formId)
  const role = form?.role
  const value = useMemo(() => (role ? { ...context, can: (r: typeof role) => hasRole(role, r) } : context), [context, role])

  const missing = form ? form.workspaceId !== context.workspace.id : error instanceof ApiError && error.status === 404
  if (missing || (error && !form)) {
    return (
      <div className="mx-auto max-w-xl p-4 py-16">
        <EmptyState
          icon={FileQuestion}
          title={missing ? "You can't open this form" : "Couldn't load this form"}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {!missing && (
                <Button disabled={isFetching} onClick={() => refetch()}>
                  Try again
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href={workspacePath(context.workspace.slug, "/forms")}>Back to forms</Link>
              </Button>
            </div>
          }
        >
          {missing ? "It was deleted, it is in another workspace, or it is shared with only some people. If you need it, ask an admin of this workspace for access." : errorMessage(error)}
        </EmptyState>
      </div>
    )
  }
  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
