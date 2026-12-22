import type { Metadata } from "next"
import { TemplatesView } from "@/features/templates/components/templates-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Templates" }

export default function TemplatesPage() {
  return (
    <WorkspacePage>
      <TemplatesView />
    </WorkspacePage>
  )
}
