"use client"

import { useParams } from "next/navigation"
import { useSubmission } from "@/features/responses/api"
import { AnswerValue, columnsFor, formatDuration } from "@/features/responses/format"
import { errorMessage } from "@/lib/api/errors"
import { PrintShell } from "./print-shell"

const fullDate = new Intl.DateTimeFormat("en", { dateStyle: "long", timeStyle: "short" })

/** One response as a document (drawer → "Print / PDF"). */
export function PrintResponse() {
  const { submissionId } = useParams<{ submissionId: string }>()
  const detail = useSubmission(submissionId)
  const d = detail.data

  return (
    <PrintShell ready={Boolean(d)} title={d ? `${d.form.title}: response` : "Response"}>
      {detail.isError && <p className="text-destructive">{errorMessage(detail.error)}</p>}
      {d && (
        <>
          <header className="mb-8 border-b pb-6">
            <p className="text-sm text-muted-foreground">Response to</p>
            <h1 className="text-2xl font-semibold">{d.form.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Submitted {fullDate.format(new Date(d.submission.createdAt))} · {formatDuration(d.submission.durationMs)} to complete · version {d.submission.version}
            </p>
          </header>
          <dl className="flex flex-col gap-6">
            {columnsFor(d.columns, d.submission.answers).map((c) => (
              <div key={c.fieldId} className="break-inside-avoid">
                <dt className="text-sm font-medium text-muted-foreground">{c.label}</dt>
                <dd className="mt-1">
                  <AnswerValue column={c} value={d.submission.answers[c.fieldId]} />
                </dd>
              </div>
            ))}
          </dl>
          <footer className="mt-10 border-t pt-4 font-mono text-xs text-muted-foreground">Response ID {d.submission.id}</footer>
        </>
      )}
    </PrintShell>
  )
}
