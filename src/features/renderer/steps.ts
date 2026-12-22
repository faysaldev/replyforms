import type { FormField } from "@/features/forms/types"

/** Where a respondent is: a page and, one question at a time, a question on it. */
export interface Place {
  page: number
  /** A question in the step; undefined = the page's first step. */
  question?: string
}

const BLOCKS = new Set<FormField["type"]>(["heading", "text_block", "divider"])

/** Splits a page into steps of one question each; headings and texts go with the question they introduce. */
export function questionSteps(fields: FormField[]): FormField[][] {
  const steps: FormField[][] = []
  let open: FormField[] = []
  for (const field of fields) {
    open.push(field)
    if (BLOCKS.has(field.type)) continue
    steps.push(open)
    open = []
  }
  // A closing text after the last question is its own step; a lone divider is nothing to show.
  if (open.some((f) => f.type !== "divider")) steps.push(open)
  return steps
}

export const stepIndex = (steps: FormField[][], question: string | undefined) => (question === undefined ? 0 : Math.max(0, steps.findIndex((s) => s.some((f) => f.id === question))))
/** What identifies a step while its page changes around it. */
export const stepKey = (step: FormField[]) => step.at(-1)?.id
