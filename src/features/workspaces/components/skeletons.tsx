import { Skeleton } from "@/components/ui/skeleton"

// Fixed widths: random ones would differ between server and client render (hydration mismatch).
const NAV_WIDTHS = ["60%", "75%", "50%", "70%", "65%", "80%", "55%", "70%"]

/**
 * CSS-only placeholder for the sidebar. shadcn's <Sidebar> switches to a Sheet on phones via a
 * JS media query, which the server cannot know, so it must not be used in server-rendered
 * fallbacks. `peer` + data attributes keep SidebarInset's inset styling identical meanwhile.
 */
export function SidebarSkeleton() {
  return (
    <div
      aria-hidden
      data-slot="sidebar"
      data-state="expanded"
      data-variant="inset"
      data-side="left"
      className="peer hidden w-(--sidebar-width) shrink-0 flex-col gap-2 p-2 md:flex"
    >
      <Skeleton className="h-12 w-full rounded-lg" />
      <div className="flex flex-col gap-1 px-2 pt-2">
        {NAV_WIDTHS.map((width, i) => (
          <div key={i} className="flex h-8 items-center gap-2">
            <Skeleton className="size-4 rounded-md" />
            <Skeleton className="h-4" style={{ width }} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6" role="status" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-48 rounded-xl" />
    </div>
  )
}
