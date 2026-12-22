import type { Metadata } from "next"
import { ApprovalsView } from "@/features/approvals/components/approvals-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Approvals" }

export default function ApprovalsPage() {
  return (
    <WorkspacePage>
      <ApprovalsView />
    </WorkspacePage>
  )
}
