"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { errorMessage } from "@/lib/api/errors"
import { useQuestions, type Range } from "../api"
import { QuestionCard } from "./question-card"

/** A summary of the answers to every question. */
export function Questions({ formId, range }: { formId: string; range: Range }) {
  const questions = useQuestions(formId, range)
  if (questions.isError) return <p className="text-sm text-destructive">{errorMessage(questions.error)}</p>
  if (!questions.data) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    )
  }
  if (questions.data.questions.length === 0) return <p className="text-sm text-muted-foreground">Publish the form to see per-question results.</p>
  return (
    <div className="flex flex-col gap-4">
      {questions.data.sampled && <p className="text-sm text-muted-foreground">Based on the most recent 20,000 responses.</p>}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {questions.data.questions.map((q) => (
          <QuestionCard key={q.fieldId} formId={formId} q={q} responses={questions.data.responses} />
        ))}
      </div>
    </div>
  )
}
