"use client"

import { BellIcon } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { workspacePath } from "@/lib/navigation"
import { useMarkRead, useUnread } from "../api"
import { NotificationList } from "./notification-list"

/** Bell in the top bar: unread count, and the latest notifications from every workspace. */
export function NotificationBell() {
  const { workspace } = useParams<{ workspace: string }>()
  const [open, setOpen] = useState(false)
  const unread = useUnread().data ?? 0
  const markRead = useMarkRead()
  const close = () => setOpen(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <BellIcon />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-medium text-white tabular-nums"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1rem))] gap-0 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <h2 className="text-sm font-semibold">
            Notifications {unread > 0 && <span className="font-normal text-muted-foreground">· {unread.toLocaleString("en")} unread</span>}
          </h2>
          <Button variant="ghost" size="sm" disabled={unread === 0} onClick={() => markRead.mutate(undefined)}>
            Mark all as read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          <NotificationList onOpen={close} />
        </div>
        <div className="flex border-t p-1.5">
          <Button variant="ghost" size="sm" className="flex-1" asChild>
            <Link href={workspacePath(workspace, "/notifications")} onClick={close}>
              See all
            </Link>
          </Button>
          <Button variant="ghost" size="sm" className="flex-1" asChild>
            <Link href={workspacePath(workspace, "/account#notifications")} onClick={close}>
              Choose what to get
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
