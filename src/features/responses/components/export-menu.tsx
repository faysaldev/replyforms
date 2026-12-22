"use client"

import { ChevronDownIcon, DownloadIcon, FileDownIcon, FileSpreadsheetIcon, MailIcon, SlidersHorizontalIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { downloadCsv, useExportJob, useStartExport, type ExportRequest } from "../api"
import type { ResponseFilters } from "../types"

/** A file the server prepares in the background. `intro` asks first; without it the export starts at once. */
export interface PendingExport {
  request: ExportRequest
  intro?: string
}

/** Follows a background export until its file is ready. */
export function ExportDialog({ formId, pending, onClose }: { formId: string; pending: PendingExport | null; onClose: () => void }) {
  return (
    <Dialog open={pending !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">{pending && <ExportProgress formId={formId} pending={pending} />}</DialogContent>
    </Dialog>
  )
}

function ExportProgress({ formId, pending: { request, intro } }: { formId: string; pending: PendingExport }) {
  const [jobId, setJobId] = useState<string | null>(null)
  const start = useStartExport(formId)
  const job = useExportJob(jobId)
  const pdf = request.format === "pdf"

  return (
    <>
      <DialogHeader>
        <DialogTitle>{pdf ? "Download as PDF" : "Large export"}</DialogTitle>
        <DialogDescription>{intro ?? "One PDF per response, together in a ZIP file."}</DialogDescription>
      </DialogHeader>
      {!jobId ? (
        <Button disabled={start.isPending} onClick={() => start.mutate(request, { onSuccess: (r) => setJobId(r.jobId), onError: (e) => toast.error(errorMessage(e)) })}>
          {start.isPending ? <Spinner data-icon="inline-start" /> : <MailIcon data-icon="inline-start" />}
          {pdf ? "Prepare the files" : "Start background export"}
        </Button>
      ) : job.data?.status === "done" && job.data.url ? (
        <Button asChild>
          <a href={job.data.url}>
            <DownloadIcon data-icon="inline-start" /> Download {job.data.rows?.toLocaleString("en")} {job.data.rows === 1 ? "response" : "responses"}
          </a>
        </Button>
      ) : job.data?.status === "failed" ? (
        <Alert variant="destructive">
          <AlertDescription>The export failed. Please try again.</AlertDescription>
        </Alert>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Spinner /> Preparing your file… We&apos;ll also email you the link, so you can close this.
        </p>
      )}
    </>
  )
}

/** CSV directly up to 10,000 rows; larger ones and PDFs are prepared in the background. */
export function ExportMenu({
  formId,
  filters,
  disabled,
  onExport,
  onPdfSettings,
}: {
  formId: string
  filters: ResponseFilters
  disabled?: boolean
  onExport: (pending: PendingExport) => void
  onPdfSettings?: () => void
}) {
  const [busy, setBusy] = useState(false)

  const csv = async () => {
    setBusy(true)
    try {
      const result = await downloadCsv(formId, filters)
      if (result.kind === "too-large") onExport({ request: { filters, format: "csv" }, intro: result.message })
      else toast.success(`Exported ${result.rows.toLocaleString("en")} response${result.rows === 1 ? "" : "s"}`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={busy}>
          {busy ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
          Export <ChevronDownIcon data-icon="inline-end" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem disabled={disabled} onSelect={() => void csv()}>
          <FileSpreadsheetIcon /> CSV (spreadsheet)
        </DropdownMenuItem>
        <DropdownMenuItem disabled={disabled} onSelect={() => onExport({ request: { filters, format: "pdf" } })}>
          <FileDownIcon /> PDF, one per response
        </DropdownMenuItem>
        {onPdfSettings && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onPdfSettings}>
              <SlidersHorizontalIcon /> PDF layout and own PDF form
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
