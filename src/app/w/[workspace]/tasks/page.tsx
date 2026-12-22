import type { Metadata } from "next"
import { TasksView } from "@/features/tasks/components/tasks-view"
import { WorkspacePage } from "@/features/workspaces/components/workspace-page"

export const metadata: Metadata = { title: "Tasks" }

export default function TasksPage() {
  return (
    <WorkspacePage>
      <TasksView />
    </WorkspacePage>
  )
}
