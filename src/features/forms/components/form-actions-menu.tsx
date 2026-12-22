"use client"

import { ArchiveIcon, ArchiveRestoreIcon, CopyIcon, LayoutTemplateIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { useWorkspace } from "@/features/workspaces/context"
import { useSubmissionCounts } from "@/features/responses/api"
import { describeCounts } from "@/features/responses/counts"
import { SaveTemplateDialog } from "@/features/templates/components/save-template-dialog"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useArchiveForm, useDeleteForm, useDuplicateForm, useUnarchiveForm } from "../api"
import type { FormSummary } from "../types"

/** Row / builder "⋯" menu. `extra` lets the builder add its own items on top. */
export function FormActionsMenu({ form, extra, afterDelete }: { form: Pick<FormSummary, "id" | "title" | "status">; extra?: ReactNode; afterDelete?: () => void }) {
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const duplicate = useDuplicateForm()
  const archive = useArchiveForm()
  const unarchive = useUnarchiveForm()
  const del = useDeleteForm(workspace.id)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const counts = useSubmissionCounts(form.id, confirmDelete)
  const archived = form.status === "ARCHIVED"

  const onError = (e: unknown) => toast.error(errorMessage(e))

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${form.title}`}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {extra}
          {!extra && (
            <DropdownMenuItem asChild>
              <Link href={workspacePath(workspace.slug, `/forms/${form.id}/edit`)}>
                <PencilIcon /> Open builder
              </Link>
            </DropdownMenuItem>
          )}
          {can("EDITOR") && (
            <>
              <DropdownMenuItem
                onSelect={() =>
                  duplicate.mutate(form.id, {
                    onSuccess: (copy) => {
                      toast.success("Form duplicated", {
                        action: { label: "Open", onClick: () => router.push(workspacePath(workspace.slug, `/forms/${copy.id}/edit`)) },
                      })
                    },
                    onError,
                  })
                }
              >
                <CopyIcon /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSavingTemplate(true)}>
                <LayoutTemplateIcon /> Save as template
              </DropdownMenuItem>
              {archived ? (
                <DropdownMenuItem onSelect={() => unarchive.mutate(form.id, { onSuccess: () => toast.success("Form restored"), onError })}>
                  <ArchiveRestoreIcon /> Unarchive
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => archive.mutate(form.id, { onSuccess: () => toast.success("Form archived"), onError })}>
                  <ArchiveIcon /> Archive
                </DropdownMenuItem>
              )}
            </>
          )}
          {can("ADMIN") && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                <Trash2Icon /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <SaveTemplateDialog form={form} open={savingTemplate} onOpenChange={setSavingTemplate} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{form.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the form, its versions and{" "}
              {counts.data && !counts.isFetching ? (
                <strong className="font-medium text-foreground">{describeCounts(counts.data)}</strong>
              ) : counts.isError ? (
                "all its responses"
              ) : (
                "its responses (counting…)"
              )}
              . Archive it instead if you might need it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={del.isPending}
              onClick={() =>
                del.mutate(form.id, {
                  onSuccess: () => {
                    setConfirmDelete(false)
                    toast.success("Form deleted")
                    afterDelete?.()
                  },
                  onError,
                })
              }
            >
              {del.isPending && <Spinner data-icon="inline-start" />}
              Delete permanently
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
