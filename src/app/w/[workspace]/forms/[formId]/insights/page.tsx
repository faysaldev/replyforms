import type { Metadata } from "next"
import { InsightsView } from "@/features/insights/components/insights-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Insights" }

export default function InsightsPage() {
  return (
    <WorkspacePage form>
      <InsightsView />
    </WorkspacePage>
  )
}
