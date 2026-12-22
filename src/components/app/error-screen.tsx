"use client"

import { RotateCwIcon, TriangleAlertIcon } from "lucide-react"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface ErrorScreenProps {
  error: unknown
  retry: () => void
  title?: string
  description?: string
  className?: string
}

/** When a screen last recovered by itself, so a crash that keeps coming back is shown. */
let recoveredAt = 0
const PAUSE = 10_000

/** What people see instead of a blank page when a screen crashes. Used by every error.tsx. */
export function ErrorScreen({ error, retry, title = "This page ran into a problem", description = "Your saved work is safe. Try again, or reload the page if it keeps happening.", className }: ErrorScreenProps) {
  useEffect(() => {
    console.error(error)
    // The page was changed from outside (see lib/dom-guard): drawing it again is all it takes.
    if (!(error instanceof DOMException) || error.name !== "NotFoundError" || Date.now() - recoveredAt < PAUSE) return
    recoveredAt = Date.now()
    retry()
  }, [error, retry])
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null

  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-3 px-6 py-24 text-center", className)}>
      <span className="inline-flex size-11 items-center justify-center rounded-xl border bg-muted/50">
        <TriangleAlertIcon className="size-5 text-muted-foreground" />
      </span>
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>
          <RotateCwIcon data-icon="inline-start" /> Try again
        </Button>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </div>
      {digest && <p className="font-mono text-xs text-muted-foreground">Error code: {digest}</p>}
    </div>
  )
}
