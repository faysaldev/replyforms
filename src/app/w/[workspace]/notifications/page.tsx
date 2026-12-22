import type { Metadata } from "next"
import { NotificationsView } from "@/features/notifications/components/notifications-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Notifications" }

export default function NotificationsPage() {
  return (
    <WorkspacePage>
      <NotificationsView />
    </WorkspacePage>
  )
}
