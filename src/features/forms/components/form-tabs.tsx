"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSubmissionCounts } from "@/features/responses/api"
import { workspacePath } from "@/lib/navigation"
import { describeCounts } from "@/features/responses/counts"
import { cn } from "@/lib/utils"

const TABS = [
  { label: "Build", path: "edit" },
  { label: "Responses", path: "responses" },
  { label: "Insights", path: "insights" },
  { label: "Automations", path: "automations" },
] as const

/** Build / Responses / Insights / Automations for one form (links, so each tab is a shareable URL). */
export function FormTabs({ workspaceSlug, formId }: { workspaceSlug: string; formId: string }) {
  const pathname = usePathname()
  const counts = useSubmissionCounts(formId).data
  return (
    <nav aria-label="Form sections" className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-muted p-0.5 [scrollbar-width:none] max-sm:w-full">
      {TABS.map((tab) => {
        const href = workspacePath(workspaceSlug, `/forms/${formId}/${tab.path}`)
        const active = pathname === href
        return (
          <Link
            key={tab.path}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center justify-center rounded-md px-3 py-1 text-sm font-medium whitespace-nowrap text-muted-foreground max-md:min-h-9 max-sm:flex-1 max-sm:px-2 transition-colors hover:text-foreground",
              active && "bg-background text-foreground shadow-xs",
            )}
          >
            {tab.label}
            {tab.path === "responses" && counts && counts.complete > 0 && (
              <span className="ml-1.5 hidden rounded-full bg-muted-foreground/15 px-1.5 text-xs tabular-nums sm:inline" title={describeCounts(counts)}>
                {` ${counts.complete.toLocaleString()}`}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
