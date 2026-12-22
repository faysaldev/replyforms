import { Suspense, type ReactNode } from "react"
import { PageSkeleton } from "./skeletons"
import { FormRoleScope } from "@/features/forms/components/form-role"
import { WorkspaceGate } from "./workspace-gate"

/**
 * Wrap every /w/[workspace] page: Suspense (URL data) + the workspace gate.
 * `form`: a page about one form, where the role on that form counts.
 * `bleed` drops the page padding for full-height tools such as the form builder.
 */
export function WorkspacePage({ children, bleed = false, form = false }: { children: ReactNode; bleed?: boolean; form?: boolean }) {
  return (
    <div className={bleed ? "h-full" : "p-4 md:p-6"}>
      <Suspense fallback={<PageSkeleton />}>
        <WorkspaceGate>{form ? <FormRoleScope>{children}</FormRoleScope> : children}</WorkspaceGate>
      </Suspense>
    </div>
  )
}
