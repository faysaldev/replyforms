"use client"

import { CircleCheckIcon, CircleXIcon } from "lucide-react"
import type { components } from "@/lib/api/schema"
import { fill, useI18n } from "@/features/i18n/context"
import { cn } from "@/lib/utils"

export type QuizReceipt = NonNullable<components["schemas"]["SubmissionReceipt"]["quiz"]>

/** Score and, if the owner shows them, every marked question with the right answer and feedback. */
export function QuizSummary({ quiz }: { quiz: QuizReceipt }) {
  const { m } = useI18n()
  return (
    <div className="mt-4 flex w-full flex-col gap-6 text-start">
      {quiz.score !== null && (
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="text-4xl font-semibold tabular-nums">{quiz.percent}%</p>
          <p className="text-muted-foreground">{fill(m.score, { score: quiz.score, max: quiz.max ?? 0 })}</p>
        </div>
      )}
      {quiz.passed !== null && (
        <p className={cn("mx-auto rounded-full border px-3 py-1 text-sm font-medium", quiz.passed ? "border-emerald-600/40 text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>{quiz.passed ? m.passed : m.failed}</p>
      )}
      {quiz.questions.length > 0 && (
        <ol className="flex flex-col gap-3">
          {quiz.questions.map((q) => (
            <li key={q.fieldId} className="rounded-xl border p-4">
              <p className="flex items-start gap-2 font-medium">
                {q.correct ? <CircleCheckIcon className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-label={m.correct} /> : <CircleXIcon className="mt-0.5 size-5 shrink-0 text-destructive" aria-label={m.wrong} />}
                <span className="min-w-0 flex-1 break-words"><bdi>{q.label}</bdi></span>
                <span className="shrink-0 text-sm font-normal text-muted-foreground tabular-nums">
                  {q.earned}/{q.points}
                </span>
              </p>
              <dl className="mt-2 grid gap-1 ps-7 text-sm">
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-muted-foreground">{m.yourAnswer}:</dt>
                  <dd className="break-words"><bdi>{q.answer || m.noAnswer}</bdi></dd>
                </div>
                {!q.correct && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-muted-foreground">{m.correctAnswer}:</dt>
                    <dd className="font-medium break-words"><bdi>{q.correctAnswer}</bdi></dd>
                  </div>
                )}
              </dl>
              {q.feedback && <p className="mt-2 ps-7 text-sm whitespace-pre-line text-muted-foreground"><bdi>{q.feedback}</bdi></p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
