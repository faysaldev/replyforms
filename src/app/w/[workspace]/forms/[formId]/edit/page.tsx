import type { Metadata } from "next"
import { BuilderView } from "@/features/builder/components/builder-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Form builder" }

// Full-bleed: the builder manages its own panels and scrolling.
export default function FormBuilderPage() {
  return (
    <WorkspacePage form bleed>
      <BuilderView />
    </WorkspacePage>
  )
}
