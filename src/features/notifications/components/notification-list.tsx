"use client"

import { AlarmClockIcon, BotIcon, InboxIcon, ListTodoIcon, MessageSquareTextIcon, PlugIcon, StampIcon, UserCheckIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { formatDay, formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useMarkRead, useNotifications, type Notification } from "../api"
import { describeNotification } from "../describe"

const ICONS: Record<Notification["type"], LucideIcon> = { response: InboxIcon, assigned: UserCheckIcon, note: MessageSquareTextIcon, automation: BotIcon, integration: PlugIcon, task: ListTodoIcon, task_due: AlarmClockIcon, approval: StampIcon, approval_done: StampIcon }

function Row({ notification: n, onOpen }: { notification: Notification; onOpen: () => void }) {
  const { title, detail, href, repeats } = describeNotification(n)
  const Icon = ICONS[n.type]
  const body = (
    <>
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm break-words", !n.read && "font-medium")}>{title}</span>
        {detail && <span className="line-clamp-2 text-sm break-words text-muted-foreground">{detail}</span>}
        <span className="text-xs text-muted-foreground">
          {formatRelative(n.createdAt)}
          {n.workspace && ` · ${n.workspace.name}`}
          {repeats && ` · ${n.count.toLocaleString("en")} times`}
        </span>
      </span>
      {!n.read && (
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </>
  )
  const className = "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
  return href ? (
    <Link href={href} className={className} onClick={onOpen}>
      {body}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onOpen}>
      {body}
    </button>
  )
}

interface NotificationListProps {
  onOpen?: () => void
  /** Offer older ones. */
  all?: boolean
  /** Leave out what was read. */
  unread?: boolean
}

/** Newest first, day by day. */
export function NotificationList({ onOpen, all = false, unread = false }: NotificationListProps) {
  const list = useNotifications(unread)
  const markRead = useMarkRead()
  const items = list.data?.pages.flatMap((p) => p.notifications) ?? []

  if (list.isPending) {
    return (
      <div className="flex flex-col gap-3 p-4" role="status" aria-label="Loading notifications">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    )
  }
  if (list.isError) return <p className="p-4 text-sm text-destructive">{errorMessage(list.error)}</p>
  if (items.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">
        {unread ? "You're up to date: nothing unread." : "Nothing yet. New responses, assignments and notes show up here."}
      </p>
    )
  }
  return (
    <>
      {[...Map.groupBy(items, (n) => formatDay(n.createdAt))].map(([day, group]) => (
        <section key={day} aria-label={day}>
          <h3 className="sticky top-0 z-1 border-y bg-muted px-4 py-1.5 text-xs font-medium text-muted-foreground in-[section:first-child]:border-t-0">{day}</h3>
          <ul className="divide-y">
            {group.map((n) => (
              <li key={n.id}>
                <Row
                  notification={n}
                  onOpen={() => {
                    if (!n.read) markRead.mutate([n.id])
                    onOpen?.()
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {all && list.hasNextPage && (
        <div className="border-t p-3 text-center">
          <Button variant="outline" size="sm" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {list.isFetchingNextPage && <Spinner data-icon="inline-start" />} Show older
          </Button>
        </div>
      )}
    </>
  )
}
