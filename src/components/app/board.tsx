"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/** For each column: an equal share where all of them fit, else most of the screen, so the next one peeks in. */
export const BOARD_COLUMN = "w-[min(18rem,85%)] shrink-0 snap-start @4xl/board:w-auto @4xl/board:min-w-0 @4xl/board:flex-1 @4xl/board:shrink"

/** Columns side by side. Too narrow for all of them: they scroll, stop at a column, and a shadow at the edge says there is more. */
export function Board({ dragging, children }: { dragging: boolean; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  useEffect(() => {
    const el = scroller.current!
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
    const resized = new ResizeObserver(check)
    resized.observe(el)
    el.addEventListener("scroll", check, { passive: true })
    return () => {
      resized.disconnect()
      el.removeEventListener("scroll", check)
    }
  }, [])
  return (
    <div className="@container/board relative">
      {/* Snapping would fight the scrolling that dragging a card to the edge starts. */}
      <div ref={scroller} className={cn("flex gap-3 overflow-x-auto pb-2", !dragging && "snap-x snap-mandatory")}>
        {children}
      </div>
      <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-background to-transparent opacity-0 transition-opacity", more && "opacity-100")} />
    </div>
  )
}
