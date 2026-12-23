"use client"

import { HistoryIcon } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useFormVersions, useRestoreVersion } from "@/features/forms/api"
import { errorMessage } from "@/lib/api/errors"
import { formatDate } from "@/lib/format"
import { useBuilderContext } from "../context"
import { useBuilderStoreApi } from "../store"

export function VersionsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly, flush } = useBuilderContext()
  const store = useBuilderStoreApi()
  const versions = useFormVersions(form.id, open)
  const restore = useRestoreVersion(form.id)

  const onRestore = async (version: number) => {
    await flush() // don't race an in-flight autosave
    restore.mutate(version, {
      onSuccess: (restored) => {
        store.getState().reset(restored.schema, restored.revision, restored.updatedAt)
        toast.success(`Draft restored from version ${version}. Publish to make it live.`)
        onOpenChange(false)
      },
      onError: (e) => toast.error(errorMessage(e)),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Version history</DialogTitle>
          <DialogDescription>Every publish saves the questions, logic, title and description as a version. Restoring one copies it into your draft; the live form changes only when you publish. Design and settings stay as they are.</DialogDescription>
        </DialogHeader>
        <ol className="max-h-[50svh] divide-y overflow-y-auto">
          {versions.isPending &&
            Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="py-3">
                <Skeleton className="h-10" />
              </li>
            ))}
          {versions.isError && (
            <li role="alert" className="flex flex-col items-center gap-3 py-10 text-center text-sm">
              <span className="text-destructive">{errorMessage(versions.error)}</span>
              <Button variant="outline" size="sm" onClick={() => void versions.refetch()}>
                Try again
              </Button>
            </li>
          )}
          {versions.data?.length === 0 && (
            <li className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <HistoryIcon className="size-5" />
              No versions yet. Publish the form to create version 1.
            </li>
          )}
          {versions.data?.map((v, i) => (
            <li key={v.version} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  Version {v.version}
                  {i === 0 && form.status === "PUBLISHED" && <Badge variant="secondary">Live</Badge>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(v.createdAt)} · {v.publishedBy.name ?? "Unknown"} · {v.questionCount} question{v.questionCount === 1 ? "" : "s"}
                </p>
              </div>
              {!readOnly && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" disabled={restore.isPending}>
                      Restore
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Restore version {v.version}?</AlertDialogTitle>
                      <AlertDialogDescription>The questions, logic, title and description of your draft are replaced by version {v.version}. {form.hasUnpublishedChanges ? "Your unpublished edits will be lost: publish them first if you may need them." : "What is live now stays in this list."}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => void onRestore(v.version)}>Restore to draft</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}
