"use client"

import { BanIcon, CheckIcon, PrinterIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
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
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { useDeleteSubmission, useSetSubmissionStatus, useSubmission } from "../api"
import { AnswerValue, formatDuration } from "../format"

const fullDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" })

/** All answers of one response, with file downloads and actions. */
export function ResponseDrawer({ formId, submissionId, onClose }: { formId: string; submissionId: string | null; onClose: () => void }) {
  const { can } = useWorkspace()
  const detail = useSubmission(submissionId)
  const setStatus = useSetSubmissionStatus(formId)
  const del = useDeleteSubmission(formId)
  const s = detail.data?.submission
  const columns = detail.data?.columns ?? []
  const onError = (e: unknown) => toast.error(errorMessage(e))

  return (
    <Sheet open={submissionId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="flex items-center gap-2">
            Response
            {s?.status === "SPAM" && <Badge variant="destructive">Spam</Badge>}
          </SheetTitle>
          <SheetDescription>{s ? `${fullDate.format(new Date(s.createdAt))} · version ${s.version} · ${formatDuration(s.durationMs)} to complete` : "Loading…"}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {detail.isPending ? (
            <div className="space-y-5">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-5 w-2/3" />
                </div>
              ))}
            </div>
          ) : detail.isError ? (
            <p className="text-sm text-destructive">{errorMessage(detail.error)}</p>
          ) : (
            <dl className="flex flex-col gap-5">
              {columns.map((c) => (
                <div key={c.fieldId} className="flex flex-col gap-1">
                  <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    {c.label}
                    {c.archived && <Badge variant="outline" className="h-4 px-1 text-[10px]">removed</Badge>}
                    {c.sensitive && <Badge variant="outline" className="h-4 px-1 text-[10px]">sensitive</Badge>}
                  </dt>
                  <dd className="text-sm">
                    <AnswerValue column={c} value={s?.answers[c.fieldId]} />
                  </dd>
                </div>
              ))}
              {s && (s.meta.referrer || s.meta.userAgent) && (
                <>
                  <Separator />
                  <div className="space-y-1 text-xs text-muted-foreground">
                    {s.meta.referrer && <p className="break-all">Referrer: {s.meta.referrer}</p>}
                    {s.meta.userAgent && <p className="break-all">Device: {s.meta.userAgent}</p>}
                    <p className="font-mono">ID: {s.id}</p>
                  </div>
                </>
              )}
            </dl>
          )}
        </div>

        {s && (
          <div className="flex flex-wrap gap-2 border-t px-5 py-3">
            <Button variant="outline" size="sm" asChild>
              <a href={`/print/responses/${s.id}`} target="_blank" rel="noreferrer">
                <PrinterIcon data-icon="inline-start" /> Print / PDF
              </a>
            </Button>
            {can("EDITOR") && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={setStatus.isPending}
                  onClick={() =>
                    setStatus.mutate(
                      { id: s.id, status: s.status === "SPAM" ? "COMPLETE" : "SPAM" },
                      { onSuccess: () => toast.success(s.status === "SPAM" ? "Moved back to responses" : "Marked as spam"), onError },
                    )
                  }
                >
                  {s.status === "SPAM" ? <CheckIcon data-icon="inline-start" /> : <BanIcon data-icon="inline-start" />}
                  {s.status === "SPAM" ? "Not spam" : "Mark as spam"}
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="ml-auto text-destructive hover:text-destructive">
                      <Trash2Icon data-icon="inline-start" /> Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this response?</AlertDialogTitle>
                      <AlertDialogDescription>The answers and any uploaded files are permanently deleted.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <Button
                        variant="destructive"
                        disabled={del.isPending}
                        onClick={() =>
                          del.mutate(s.id, {
                            onSuccess: () => {
                              toast.success("Response deleted")
                              onClose()
                            },
                            onError,
                          })
                        }
                      >
                        Delete permanently
                      </Button>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
