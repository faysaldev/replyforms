import type { Metadata } from "next"
import { FormsView } from "@/features/forms/components/forms-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Forms" }

export default function FormsPage() {
  return (
    <WorkspacePage>
      <FormsView />
    </WorkspacePage>
  )
}
