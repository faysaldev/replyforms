"use client"

import { BanIcon, CheckIcon, FileDownIcon, FilePenLineIcon, PrinterIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { ResponseApprovals } from "@/features/approvals/components/response-approvals"
import { ResponseContact } from "@/features/leads/components/response-contact"
import { TasksPanel } from "@/features/tasks/components/tasks-panel"
import { usePdfTemplate } from "@/features/pdf/api"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { downloadPdf, useSubmission } from "../api"
import { AnswerValue, columnsFor, formatDuration } from "../format"
import { sourceLabel } from "../types"
import { useResponseActions } from "../undo"
import { PaymentSummary } from "./payment-summary"
import { ResponseNotes } from "./response-notes"
import { ReviewPanel } from "./review-panel"

const fullDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" })

function PdfMenu({ formId, submissionId }: { formId: string; submissionId: string }) {
  const [busy, setBusy] = useState(false)
  const fillable = usePdfTemplate(formId).data?.fillable
  const download = (variant: "standard" | "filled") => {
    setBusy(true)
    downloadPdf(submissionId, variant)
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => setBusy(false))
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy}>
          {busy ? <Spinner data-icon="inline-start" /> : <FileDownIcon data-icon="inline-start" />} PDF
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem onSelect={() => download("standard")}>
          <FileDownIcon /> Download PDF
        </DropdownMenuItem>
        {fillable && (
          <DropdownMenuItem onSelect={() => download("filled")}>
            <FilePenLineIcon /> <span className="truncate">Fill in {fillable.fileName}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <a href={`/print/responses/${submissionId}`} target="_blank" rel="noreferrer">
            <PrinterIcon /> Print
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One response: follow-up, answers with file downloads, notes and actions. */
export function ResponseDrawer({ formId, submissionId, onClose }: { formId: string; submissionId: string | null; onClose: () => void }) {
  const { can } = useWorkspace()
  const detail = useSubmission(submissionId)
  const actions = useResponseActions(formId)
  const s = detail.data?.submission
  const columns = columnsFor(detail.data?.columns ?? [], s?.answers ?? {})

  return (
    <Sheet open={submissionId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="flex items-center gap-2">
            Response{" "}
            {s?.status === "SPAM" && <Badge variant="destructive">Spam</Badge>}
            {s?.status === "PARTIAL" && <Badge variant="secondary">Unfinished</Badge>}
            {s?.status === "TEST" && <Badge variant="outline">Test</Badge>}
          </SheetTitle>
          <SheetDescription>{s ? `${fullDate.format(new Date(s.createdAt))} · version ${s.version} · ${formatDuration(s.durationMs)} to complete` : "Loading…"}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {s && <ReviewPanel key={s.id} formId={formId} submission={s} />}
          {s && s.status !== "SPAM" && s.status !== "TEST" && <ResponseContact submission={s} />}
          <div className="px-5 py-4">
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
              <div className="flex flex-col gap-6">
                {s?.payment && <PaymentSummary payment={s.payment} />}
                <dl className="flex flex-col gap-5">
                  {columns.map((c) => (
                    <div key={c.fieldId} className="flex flex-col gap-1">
                      <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        {c.label}
                        {c.archived && (
                          <Badge variant="outline" className="h-4 px-1 text-[10px]">
                            removed
                          </Badge>
                        )}
                        {c.sensitive && (
                          <Badge variant="outline" className="h-4 px-1 text-[10px]">
                            sensitive
                          </Badge>
                        )}
                      </dt>
                      <dd className="text-sm">
                        <AnswerValue column={c} value={s?.answers[c.fieldId]} />
                      </dd>
                    </div>
                  ))}
                </dl>
                {s && (
                  <>
                    <Separator />
                    {s.status === "COMPLETE" && <ResponseApprovals formId={formId} submissionId={s.id} />}
                    <TasksPanel submissionId={s.id} />
                    <Separator />
                    <ResponseNotes formId={formId} submissionId={s.id} />
                    <Separator />
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {s.meta.offlineAt && <p>Filled in without internet on {fullDate.format(new Date(s.meta.offlineAt))}, sent later</p>}
                      <p className="break-words">
                        Came from: {sourceLabel(s.meta.source)}
                        {[
                          ["campaign", s.meta.utm.campaign],
                          ["medium", s.meta.utm.medium],
                          ["term", s.meta.utm.term],
                          ["content", s.meta.utm.content],
                        ].map(([name, value]) => value && ` · ${name}: ${value}`)}
                      </p>
                      {s.meta.referrer && <p className="break-all">Referrer: {s.meta.referrer}</p>}
                      {s.meta.userAgent && <p className="break-all">Device: {s.meta.userAgent}</p>}
                      <p className="font-mono">ID: {s.id}</p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {s && (
          <div className="flex flex-wrap gap-2 border-t px-5 py-3">
            <PdfMenu formId={formId} submissionId={s.id} />
            {can("EDITOR") && (
              <>
                {(s.status === "COMPLETE" || s.status === "SPAM") && (
                  <Button variant="outline" size="sm" onClick={() => (s.status === "SPAM" ? actions.restore([s]) : actions.markSpam([s]))}>
                    {s.status === "SPAM" ? <CheckIcon data-icon="inline-start" /> : <BanIcon data-icon="inline-start" />}
                    {s.status === "SPAM" ? "Not spam" : "Mark as spam"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-auto text-destructive hover:text-destructive"
                  onClick={() => {
                    actions.remove([s])
                    onClose()
                  }}
                >
                  <Trash2Icon data-icon="inline-start" /> Delete
                </Button>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
