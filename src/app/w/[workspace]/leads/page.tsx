import type { Metadata } from "next"
import { LeadsView } from "@/features/leads/components/leads-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Contacts" }

export default function LeadsPage() {
  return (
    <WorkspacePage>
      <LeadsView />
    </WorkspacePage>
  )
}
