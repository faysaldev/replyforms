"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { errorMessage } from "@/lib/api/errors"
import { useFunnel, useQuestions, type Range } from "../api"

/** How far people got, question by question. */
export function DropOff({ formId, range }: { formId: string; range: Range }) {
  const funnel = useFunnel(formId, range)
  const questions = useQuestions(formId, range)
  if (funnel.isError) return <p className="text-sm text-destructive">{errorMessage(funnel.error)}</p>
  return (
    <Card>
      <CardHeader>
        <CardTitle>Drop-off</CardTitle>
        <CardDescription>How far people got after starting. Submitting counts as reaching every question, also those left empty or skipped by logic.</CardDescription>
      </CardHeader>
      <CardContent>
        {!funnel.data ? (
          <Skeleton className="h-64" />
        ) : funnel.data.started === 0 ? (
          <p className="text-sm text-muted-foreground">No one has started the form in this period.</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {funnel.data.steps.map((step, i) => {
              const share = step.reached / funnel.data.started
              const prev = i === 0 ? funnel.data.started : funnel.data.steps[i - 1]!.reached
              const lost = prev - step.reached
              const total = questions.data?.responses ?? 0
              // Sampled summaries only know the most recent responses.
              const answered = questions.data?.sampled ? undefined : questions.data?.questions.find((q) => q.fieldId === step.fieldId)?.answered
              const empty = answered === undefined ? 0 : total - answered
              return (
                <li key={step.fieldId} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 break-words">
                      <span className="mr-1.5 text-muted-foreground tabular-nums">{i + 1}.</span>
                      {step.label}
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {step.reached.toLocaleString()} · {Math.round(share * 100)}%{lost > 0 && <span className="ml-1.5 text-destructive">−{lost.toLocaleString()}</span>}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${share * 100}%` }} />
                  </div>
                  {empty > 0 && (
                    <p className="text-sm text-muted-foreground tabular-nums">
                      Left empty in {empty.toLocaleString()} of {total.toLocaleString()} responses
                    </p>
                  )}
                </li>
              )
            })}
            <li className="border-t pt-3 text-sm text-muted-foreground">
              {funnel.data.completed.toLocaleString()} of {funnel.data.started.toLocaleString()} who started submitted.
            </li>
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
