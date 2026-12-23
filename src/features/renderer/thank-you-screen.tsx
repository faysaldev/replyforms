"use client"

import { CircleCheckIcon } from "lucide-react"
import type { ReactNode } from "react"
import { useI18n } from "@/features/i18n/context"
import { QuizSummary, type QuizReceipt } from "./quiz-summary"

export interface ThankYou {
  title?: string | null
  message?: string | null
  /** Where the respondent is being sent. */
  redirectUrl?: string | null
  quiz?: QuizReceipt | null
  /** Under the message, for the team trying the form. */
  note?: string | null
  /** Under the message: a button to go on with. */
  action?: ReactNode
}

/** What respondents see when their response is in. */
export function ThankYouScreen({ title, message: written, quiz, note, action, children }: ThankYou & { children?: ReactNode }) {
  const { m } = useI18n()
  // A title of one's own may not say that it worked ("Small project"); the standard title does.
  const message = written || (title && !quiz ? m.recorded : null)
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center" role="status">
      <CircleCheckIcon className="size-10 text-emerald-600 motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in-0 motion-safe:zoom-in-50" />
      <h2 className="rf-title text-xl font-semibold break-words">{title || m.thanks}</h2>
      {message && (
        <p className="max-w-md break-words whitespace-pre-line text-muted-foreground">
          <bdi>{message}</bdi>
        </p>
      )}
      {quiz && <QuizSummary quiz={quiz} />}
      {note && <p className="max-w-md text-sm break-words text-muted-foreground">{note}</p>}
      {action}
      {children}
    </div>
  )
}
