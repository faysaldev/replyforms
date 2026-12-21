import { api } from "@/lib/api/client"

/** A random id per form in this browser: counts unique visitors without personal data. */
export function visitorIdFor(slug: string): string {
  const key = `ff:visitor:${slug}`
  try {
    const existing = localStorage.getItem(key)
    if (existing) return existing
    const id = crypto.randomUUID()
    localStorage.setItem(key, id)
    return id
  } catch {
    return crypto.randomUUID() // storage blocked: still count, just not deduplicated
  }
}

type EventType = "view" | "start" | "progress"

/** Fire-and-forget: analytics must never slow down or break the form. */
export function sendEvent(slug: string, visitorId: string, type: EventType, fieldId?: string) {
  void api.POST("/public/forms/{slug}/events", { params: { path: { slug } }, body: { visitorId, type, fieldId } }).catch(() => undefined)
}

/**
 * Turns "a question was answered" into at most one `start` and one `progress` per new
 * furthest question, so a respondent sends a handful of events, not one per keystroke.
 */
export function createProgressTracker(slug: string, visitorId: string, order: string[]) {
  let started = false
  let furthest = -1
  return (fieldId: string) => {
    if (!started) {
      started = true
      sendEvent(slug, visitorId, "start")
    }
    const index = order.indexOf(fieldId)
    if (index > furthest) {
      furthest = index
      sendEvent(slug, visitorId, "progress", fieldId)
    }
  }
}
