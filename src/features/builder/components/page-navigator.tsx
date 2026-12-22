"use client"

import { CircleAlertIcon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { scrollToElement } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { currentPageId, useBuilder, useBuilderStoreApi } from "../store"

/** Always-visible list of pages with field counts. The current page is where clicked fields go. */
export function PageNavigator({ onPick }: { onPick?: () => void }) {
  const store = useBuilderStoreApi()
  const { insertPage } = useBuilderContext()
  const pages = useBuilder((s) => s.def.pages)
  const issues = useBuilder((s) => s.issues)
  const current = useBuilder(currentPageId)
  if (pages.length < 2) return null

  return (
    <nav aria-label="Pages" className="shrink-0 border-b p-3">
      <div className="mb-1 flex items-center justify-between pl-2.5">
        <h2 className="text-xs font-medium text-muted-foreground">Pages</h2>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Add a page"
          onClick={() => {
            insertPage()
            onPick?.()
          }}
        >
          <PlusIcon />
        </Button>
      </div>
      <ol className="max-h-40 overflow-y-auto">
        {pages.map((page, i) => (
          <li key={page.id}>
            <button
              type="button"
              aria-current={page.id === current || undefined}
              onClick={() => {
                store.getState().focusPage(page.id)
                scrollToElement(`page-${page.id}`, "start")
                onPick?.()
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                page.id === current && "bg-muted font-medium",
              )}
            >
              <span className="flex-1 truncate">{page.title || `Page ${i + 1}`}</span>
              {page.fieldIds.some((id) => issues[id]) && <CircleAlertIcon className="size-4 text-destructive" aria-label="Has problems" />}
              <span className="text-xs text-muted-foreground tabular-nums">
                {page.fieldIds.length}
                <span className="sr-only"> {page.fieldIds.length === 1 ? "field" : "fields"}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
