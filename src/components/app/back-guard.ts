import { useEffect, useRef } from "react"

/**
 * The Back button can't be stopped, only answered. While something is unsaved, a second
 * history entry for the same page takes the first Back; then the page asks. An entry that
 * is no longer needed is skipped, so Back never seems to do nothing.
 */
interface Marks {
  /** The page as it was opened. */
  rfBase?: boolean
  /** The extra entry on top of it. */
  rfGuard?: boolean
}
const marks = () => (window.history.state ?? {}) as Marks

/** Who asks, innermost last: a dialog comes before the page under it. */
const guards: (() => void)[] = []
// After a reload the extra entry is still there, so Back has to skip it from the start.
let onGuard = typeof window !== "undefined" && Boolean(marks().rfGuard)
let leaving = false

function onPopState() {
  const { rfBase, rfGuard } = marks()
  const back = onGuard && !rfGuard && Boolean(rfBase)
  onGuard = Boolean(rfGuard)
  if (!back) return
  const ask = leaving ? undefined : guards.at(-1)
  leaving = false
  if (!ask) return window.history.back() // to where Back was meant to go
  window.history.forward()
  ask()
}

if (typeof window !== "undefined") window.addEventListener("popstate", onPopState)

function arm() {
  if (!marks().rfGuard) {
    window.history.replaceState({ ...window.history.state, rfBase: true }, "")
    window.history.pushState({ ...window.history.state, rfBase: undefined, rfGuard: true }, "")
  }
  onGuard = true
}

/** Calls `ask` instead of going back while `active`. */
export function useBackGuard(active: boolean, ask: () => void) {
  const latest = useRef(ask)
  useEffect(() => {
    latest.current = ask
  })
  useEffect(() => {
    if (!active) return
    const run = () => latest.current()
    arm()
    guards.push(run)
    return () => void guards.splice(guards.indexOf(run), 1)
  }, [active])
}

/** Goes back after all, once the person said so. */
export function goBack() {
  leaving = true
  window.history.back()
}
