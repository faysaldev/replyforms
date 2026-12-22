import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { NotificationBell } from "@/features/notifications/components/notification-bell"
import { AppSidebar } from "@/features/workspaces/components/app-sidebar"
import { SidebarSkeleton } from "@/features/workspaces/components/skeletons"
import { WorkspaceShell } from "@/features/workspaces/components/workspace-shell"
import { WorkspaceTitle } from "@/features/workspaces/components/workspace-title"

// Only the parts that read the URL (sidebar, title, page content) suspend; the frame and
// {children} are always in the static shell, so every page can navigate instantly.
export default function WorkspaceLayout({ children }: LayoutProps<"/w/[workspace]">) {
  return (
    <WorkspaceShell
      sidebar={
        <Suspense fallback={<SidebarSkeleton />}>
          <AppSidebar />
        </Suspense>
      }
      title={
        <Suspense fallback={<Skeleton className="h-4 w-40" />}>
          <WorkspaceTitle />
        </Suspense>
      }
      actions={
        <Suspense fallback={null}>
          <NotificationBell />
        </Suspense>
      }
    >
      {children}
    </WorkspaceShell>
  )
}
