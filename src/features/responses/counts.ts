import type { components } from "@/lib/api/schema"

export type ResponseCounts = components["schemas"]["ResponseCounts"]
type Status = "COMPLETE" | "PARTIAL" | "SPAM" | "TEST"

const KEY = { COMPLETE: "complete", PARTIAL: "partial", SPAM: "spam", TEST: "test" } as const

/** "3 responses, 1 unfinished, 2 spam, 1 test" */
export function describeCounts(c: ResponseCounts): string {
  const parts = [`${c.complete.toLocaleString()} ${c.complete === 1 ? "response" : "responses"}`]
  if (c.partial > 0) parts.push(`${c.partial.toLocaleString()} unfinished`)
  if (c.spam > 0) parts.push(`${c.spam.toLocaleString()} spam`)
  if (c.test > 0) parts.push(`${c.test.toLocaleString()} test`)
  return parts.join(", ")
}

/** Counts after moving responses to another status, or removing them (`to` null). */
export function moveCounts(counts: ResponseCounts, from: readonly Status[], to: Status | null): ResponseCounts {
  const next = { ...counts }
  for (const status of from) {
    next[KEY[status]] = Math.max(0, next[KEY[status]] - 1)
    if (to) next[KEY[to]] += 1
  }
  return next
}
