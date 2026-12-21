import type { Metadata } from "next"
import { SettingsView } from "@/features/workspaces/components/settings/settings-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Workspace settings" }

export default function SettingsPage() {
  return (
    <WorkspacePage>
      <SettingsView />
    </WorkspacePage>
  )
}
