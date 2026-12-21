import { Suspense, type ReactNode } from "react"
import { PageSkeleton } from "./skeletons"
import { WorkspaceGate } from "./workspace-gate"

/**
 * Wrap every /w/[workspace] page: Suspense (URL data) + the workspace gate.
 * `bleed` drops the page padding for full-height tools such as the form builder.
 */
export function WorkspacePage({ children, bleed = false }: { children: ReactNode; bleed?: boolean }) {
  return (
    <div className={bleed ? "h-full" : "p-4 md:p-6"}>
      <Suspense fallback={<PageSkeleton />}>
        <WorkspaceGate>{children}</WorkspaceGate>
      </Suspense>
    </div>
  )
}
