"use client"

import { SettingsIcon } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useWorkspace } from "@/features/workspaces/context"
import { useUrlParams } from "@/hooks/use-url-params"
import { workspacePath } from "@/lib/navigation"
import { useMarkRead, useUnread } from "../api"
import { NotificationList } from "./notification-list"

export function NotificationsView() {
  const { workspace } = useWorkspace()
  const unread = useUnread().data ?? 0
  const markRead = useMarkRead()
  const { params, setParams } = useUrlParams()
  const onlyUnread = params.get("show") === "unread"
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        title="Notifications"
        description={`${unread ? `${unread.toLocaleString("en")} unread. ` : ""}From all your workspaces, kept for 90 days. Similar news is grouped into one, and opening it marks it as read.`}
        actions={
          <>
            <Button variant="outline" disabled={unread === 0} onClick={() => markRead.mutate(undefined)}>
              Mark all as read
            </Button>
            <Button variant="outline" asChild>
              <Link href={workspacePath(workspace.slug, "/account#notifications")}>
                <SettingsIcon data-icon="inline-start" /> Preferences
              </Link>
            </Button>
          </>
        }
      />
      <Tabs value={onlyUnread ? "unread" : "all"} onValueChange={(v) => setParams({ show: v === "unread" ? v : null })}>
        <TabsList aria-label="Which notifications">
          <TabsTrigger value="all" className="px-3">
            All
          </TabsTrigger>
          <TabsTrigger value="unread" className="px-3">
            Unread {unread > 0 && <Badge>{unread > 99 ? "99+" : unread}</Badge>}
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <Card className="gap-0 overflow-hidden py-0">
        <NotificationList all unread={onlyUnread} />
      </Card>
    </div>
  )
}
