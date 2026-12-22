import type { Metadata } from "next"
import { AutomationsView } from "@/features/automations/components/automations-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Automations" }

export default function AutomationsPage() {
  return (
    <WorkspacePage form>
      <AutomationsView />
    </WorkspacePage>
  )
}
