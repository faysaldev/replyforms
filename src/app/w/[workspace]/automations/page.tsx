import type { Metadata } from "next"
import { WorkspaceAutomationsView } from "@/features/automations/components/workspace-automations-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Automations" }

export default function AutomationsPage() {
  return (
    <WorkspacePage>
      <WorkspaceAutomationsView />
    </WorkspacePage>
  )
}
