"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type User = components["schemas"]["User"]
export type Me = components["schemas"]["Me"]

/** Current user + workspaces. Resolves to `null` when signed out (never throws 401). */
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async (): Promise<Me | null> => {
      try {
        return await unwrap(api.GET("/users/me"))
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    staleTime: 60_000,
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name?: string; avatarUrl?: string | null }) => unwrap(api.PATCH("/users/me", { body })),
    onSuccess: ({ user }) => qc.setQueryData<Me | null>(queryKeys.me, (me) => (me ? { ...me, user } : me)),
  })
}

export function useChangePassword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { currentPassword?: string; newPassword: string }) =>
      unwrap(api.PATCH("/users/me/password", { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me }),
  })
}
