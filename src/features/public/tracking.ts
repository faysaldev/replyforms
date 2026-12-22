import { api } from "@/lib/api/client"

const attemptKey = (slug: string) => `ff:attempt:${slug}`

/**
 * A random id for one attempt at a form, without personal data. It survives refreshes and
 * later visits, and is replaced after a submit, so views, starts and responses all count
 * the same thing.
 */
export function attemptIdFor(slug: string): string {
  const key = attemptKey(slug)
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

/** Call after a successful submit: filling in the form again is a new attempt. */
export function endAttempt(slug: string) {
  try {
    localStorage.removeItem(attemptKey(slug))
  } catch {
    /* storage blocked: every load is a new attempt anyway */
  }
}

/** This browser, for forms that accept one response per person. Not linked to anything personal. */
export function deviceId(): string {
  const key = "ff:device"
  try {
    const id = localStorage.getItem(key) ?? crypto.randomUUID()
    localStorage.setItem(key, id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

type FormEvent = { type: "view" } | { type: "start" } | { type: "progress"; fieldId: string } | { type: "page"; pageId: string; ms: number }

/** Where this visit came from: the link's utm_source, else the site that linked (or embeds) the form. */
export function trafficSource(): string | undefined {
  const tagged = new URLSearchParams(window.location.search).get("utm_source")?.trim()
  if (tagged) return tagged.slice(0, 200)
  try {
    const host = new URL(document.referrer).hostname
    return host === window.location.hostname ? undefined : host
  } catch {
    return undefined // opened directly
  }
}

/** The link's other utm_ tags. */
export function campaignTags() {
  const params = new URLSearchParams(window.location.search)
  const tags = Object.fromEntries(
    (["medium", "campaign", "term", "content"] as const).flatMap((name) => {
      const value = params.get(`utm_${name}`)?.trim()
      return value ? [[name, value.slice(0, 200)]] : []
    }),
  )
  return Object.keys(tags).length ? tags : undefined
}

/** Fire-and-forget: analytics must never slow down or break the form. */
export function sendEvent(slug: string, visitorId: string, event: FormEvent) {
  void api.POST("/public/forms/{slug}/events", { params: { path: { slug } }, body: { visitorId, ...event, source: trafficSource() } }).catch(() => undefined)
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
      sendEvent(slug, visitorId, { type: "start" })
    }
    const index = order.indexOf(fieldId)
    if (index > furthest) {
      furthest = index
      sendEvent(slug, visitorId, { type: "progress", fieldId })
    }
  }
}
