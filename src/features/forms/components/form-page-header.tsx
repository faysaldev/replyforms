"use client"

import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspace } from "@/features/workspaces/context"
import { useForm } from "../api"
import { formsListPath } from "../list-address"
import { FormTabs } from "./form-tabs"
import { StatusBadge } from "./status-badge"

/** Header for a form's Responses / Insights pages. */
export function FormPageHeader({ formId }: { formId: string }) {
  const { workspace } = useWorkspace()
  const form = useForm(formId)
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="icon-sm" asChild>
          <Link href={formsListPath(workspace.slug, form.data?.folderId)} aria-label="Back to forms">
            <ArrowLeftIcon />
          </Link>
        </Button>
        {form.data ? (
          <>
            <h1 className="truncate text-xl font-semibold tracking-tight">{form.data.title}</h1>
            <StatusBadge status={form.data.status} />
          </>
        ) : (
          <Skeleton className="h-6 w-48" />
        )}
      </div>
      <FormTabs workspaceSlug={workspace.slug} formId={formId} />
    </div>
  )
}
