"use client"

import { DownloadIcon, MailIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { downloadCsv, useExportJob, useStartExport } from "../api"
import type { ResponseFilters } from "../types"

/** "Export CSV": direct download up to 10,000 rows; beyond that a background export + email. */
export function ExportButton({ formId, filters, disabled }: { formId: string; filters: ResponseFilters; disabled?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [tooLarge, setTooLarge] = useState<string | null>(null)
  const [jobId, setJobId] = useState<string | null>(null)
  const start = useStartExport(formId)
  const job = useExportJob(jobId)

  const run = async () => {
    setBusy(true)
    try {
      const result = await downloadCsv(formId, filters)
      if (result.kind === "too-large") setTooLarge(result.message)
      else toast.success(`Exported ${result.rows.toLocaleString()} response${result.rows === 1 ? "" : "s"}`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const close = () => {
    setTooLarge(null)
    setJobId(null)
  }

  return (
    <>
      <Button variant="outline" onClick={() => void run()} disabled={busy || disabled}>
        {busy ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
        Export CSV
      </Button>
      <Dialog open={tooLarge !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Large export</DialogTitle>
            <DialogDescription>{tooLarge}</DialogDescription>
          </DialogHeader>
          {!jobId ? (
            <Button
              disabled={start.isPending}
              onClick={() => start.mutate(filters, { onSuccess: (r) => setJobId(r.jobId), onError: (e) => toast.error(errorMessage(e)) })}
            >
              {start.isPending ? <Spinner data-icon="inline-start" /> : <MailIcon data-icon="inline-start" />}
              Start background export
            </Button>
          ) : job.data?.status === "done" && job.data.url ? (
            <Button asChild>
              <a href={job.data.url}>
                <DownloadIcon data-icon="inline-start" /> Download {job.data.rows?.toLocaleString()} responses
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
        </DialogContent>
      </Dialog>
    </>
  )
}
