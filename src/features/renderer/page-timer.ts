import { useEffect, useRef } from "react"

/** Shorter visits are someone clicking through, or a page that skipped itself. */
const MIN_MS = 300
const DAY_MS = 86_400_000

/** Measures how long each page is on screen; time in another tab doesn't count. null = no page. */
export function usePageTimer(pageId: string | null, onPage: ((pageId: string, ms: number) => void) | undefined) {
  const report = useRef(onPage)
  useEffect(() => {
    report.current = onPage
  }, [onPage])

  const current = useRef<{ id: string; ms: number; since: number | null } | null>(null)
  useEffect(() => {
    const now = performance.now()
    const left = current.current
    if (left && left.id !== pageId) {
      const ms = Math.round(left.ms + (left.since === null ? 0 : now - left.since))
      if (ms >= MIN_MS) report.current?.(left.id, Math.min(ms, DAY_MS))
    }
    if (left?.id !== pageId) current.current = pageId === null ? null : { id: pageId, ms: 0, since: document.hidden ? null : now }
  }, [pageId])

  useEffect(() => {
    const onVisibility = () => {
      const page = current.current
      if (!page) return
      if (document.hidden && page.since !== null) {
        page.ms += performance.now() - page.since
        page.since = null
      } else if (!document.hidden) page.since ??= performance.now()
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [])
}
