"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { useMe } from "@/features/users/api"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Notification = components["schemas"]["Notification"]
type Page = components["schemas"]["NotificationPage"]
export type NotificationPreferences = components["schemas"]["NotificationPreferences"]

/** Checked every minute while the tab is visible, and when coming back to it. */
export function useUnread() {
  const signedIn = Boolean(useMe().data)
  return useQuery({
    queryKey: queryKeys.unread,
    queryFn: async () => (await unwrap(api.GET("/notifications/unread"))).unread,
    enabled: signedIn,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  })
}

export function useNotifications(enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.notificationList,
    queryFn: ({ pageParam }) => unwrap(api.GET("/notifications", { params: { query: { cursor: pageParam ?? undefined, limit: 20 } } })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    staleTime: 0,
  })
}

/** Without ids: everything. The list and the badge change before the server answers. */
export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[] | undefined) => unwrap(api.POST("/notifications/read", { body: ids ? { ids } : {} })),
    onMutate: (ids) => {
      let changed = 0
      qc.setQueryData<InfiniteData<Page>>(queryKeys.notificationList, (data) => {
        if (!data) return data
        const read = (n: Notification) => {
          if (n.read || (ids && !ids.includes(n.id))) return n
          changed++
          return { ...n, read: true }
        }
        return { ...data, pages: data.pages.map((p) => ({ ...p, notifications: p.notifications.map(read) })) }
      })
      qc.setQueryData<number>(queryKeys.unread, (n = 0) => (ids ? Math.max(0, n - changed) : 0))
    },
    onSuccess: ({ unread }) => qc.setQueryData(queryKeys.unread, unread),
    onError: () => void qc.invalidateQueries({ queryKey: queryKeys.notifications }),
  })
}

export function useNotificationPreferences() {
  return useQuery({ queryKey: queryKeys.notificationPreferences, queryFn: async () => (await unwrap(api.GET("/notifications/preferences"))).preferences })
}

export function useSaveNotificationPreferences() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: NotificationPreferences) => (await unwrap(api.PUT("/notifications/preferences", { body }))).preferences,
    onMutate: (next) => {
      const previous = qc.getQueryData<NotificationPreferences>(queryKeys.notificationPreferences)
      qc.setQueryData(queryKeys.notificationPreferences, next)
      return { previous }
    },
    onError: (_e, _next, ctx) => qc.setQueryData(queryKeys.notificationPreferences, ctx?.previous),
  })
}
