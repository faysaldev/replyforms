import { Suspense, type ReactNode } from "react"
import { PageSkeleton } from "./skeletons"
import { WorkspaceGate } from "./workspace-gate"

/** Wrap every /w/[workspace] page: Suspense (URL data) + the workspace gate. */
export function WorkspacePage({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkspaceGate>{children}</WorkspaceGate>
    </Suspense>
  )
}
