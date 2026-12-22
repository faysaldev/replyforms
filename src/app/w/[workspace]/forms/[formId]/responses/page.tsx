import type { Metadata } from "next"
import { ResponsesView } from "@/features/responses/components/responses-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Responses" }

export default function ResponsesPage() {
  return (
    <WorkspacePage form>
      <ResponsesView />
    </WorkspacePage>
  )
}
