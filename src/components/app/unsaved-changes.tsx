"use client"

import { useRouter } from "next/navigation"
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react"
import { useUnsavedGuard } from "./unsaved-guard"

type Report = (id: string, dirty: boolean) => void

const ReportContext = createContext<Report>(() => undefined)

/** Tells the <UnsavedChanges> around it that a form here has edits that aren't saved. */
export function useReportUnsaved(dirty: boolean) {
  const id = useId()
  const report = useContext(ReportContext)
  useEffect(() => {
    report(id, dirty)
    return () => report(id, false)
  }, [id, dirty, report])
}

/** The in-app address a click would open in this tab, if any. */
function inAppTarget(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null
  const link = e.target instanceof Element ? e.target.closest("a") : null
  if (!link?.href || (link.target && link.target !== "_self") || link.hasAttribute("download")) return null
  const url = new URL(link.href)
  const here = window.location
  if (url.origin !== here.origin || (url.pathname === here.pathname && url.search === here.search)) return null
  return url.pathname + url.search + url.hash
}

/**
 * Asks before edits on a page get lost: when a link is followed, with Back, when the tab closes, and
 * wherever the page calls `guard(action)` itself. Discarding starts the forms inside afresh.
 */
export function UnsavedChanges({ children }: { children: (guard: (action: () => void) => void) => ReactNode }) {
  const router = useRouter()
  const [unsaved, setUnsaved] = useState<ReadonlySet<string>>(new Set())
  const [round, setRound] = useState(0)
  const [action, setAction] = useState<(() => void) | null>(null)
  const dirty = unsaved.size > 0

  const report = useCallback<Report>(
    (id, on) =>
      setUnsaved((all) => {
        if (all.has(id) === on) return all
        const next = new Set(all)
        if (on) next.add(id)
        else next.delete(id)
        return next
      }),
    [],
  )
  const { requestClose, prompt } = useUnsavedGuard(dirty, (byBack) => {
    setRound((n) => n + 1)
    if (!byBack) action?.()
  })
  const guard = (run: () => void) => {
    if (!dirty) return run()
    setAction(() => run)
    requestClose()
  }

  const latest = useRef(guard)
  useEffect(() => {
    latest.current = guard
  })
  useEffect(() => {
    if (!dirty) return
    // Before React and Next see the click, so any link anywhere on the page is covered.
    const onClick = (e: MouseEvent) => {
      const to = inAppTarget(e)
      if (!to) return
      e.preventDefault()
      e.stopPropagation()
      latest.current(() => router.push(to))
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [dirty, router])

  return (
    <ReportContext value={report}>
      <div key={round} className="contents">
        {children(guard)}
      </div>
      {prompt}
    </ReportContext>
  )
}
