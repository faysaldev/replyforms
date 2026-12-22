"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

type S = components["schemas"]
export type ApiKey = S["ApiKey"]
export type ApiScope = ApiKey["scopes"][number]
export type MailServer = S["MailServer"]
export type PersonMatches = S["PersonMatches"]

const byWorkspace = (workspaceId: string) => ({ params: { path: { workspaceId } } })

export function useApiKeys(workspaceId: string) {
  return useQuery({ queryKey: queryKeys.apiKeys(workspaceId), queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/api-keys", byWorkspace(workspaceId)))).apiKeys })
}

/** Answers the key itself, which is shown only this once. */
export function useCreateApiKey(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; scopes: ApiScope[]; expiresInDays: number | null }) => unwrap(api.POST("/workspaces/{workspaceId}/api-keys", { ...byWorkspace(workspaceId), body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.apiKeys(workspaceId) }),
  })
}

export function useDeleteApiKey(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (keyId: string) => unwrap(api.DELETE("/workspaces/{workspaceId}/api-keys/{keyId}", { params: { path: { workspaceId, keyId } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.apiKeys(workspaceId) }),
  })
}

export function useMailServer(workspaceId: string) {
  return useQuery({ queryKey: queryKeys.mailServer(workspaceId), queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/mail-server", byWorkspace(workspaceId)))).mailServer })
}

export function useSaveMailServer(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { host: string; port: number; username?: string; password?: string; fromEmail: string; fromName?: string }) =>
      (await unwrap(api.PUT("/workspaces/{workspaceId}/mail-server", { ...byWorkspace(workspaceId), body }))).mailServer,
    onSuccess: (mailServer) => qc.setQueryData(queryKeys.mailServer(workspaceId), mailServer),
  })
}

export function useDeleteMailServer(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => unwrap(api.DELETE("/workspaces/{workspaceId}/mail-server", byWorkspace(workspaceId))), onSuccess: () => qc.setQueryData(queryKeys.mailServer(workspaceId), null) })
}

export function useTestMailServer(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.POST("/workspaces/{workspaceId}/mail-server/test", byWorkspace(workspaceId))),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.mailServer(workspaceId) }),
  })
}

export function useFindPerson(workspaceId: string) {
  return useMutation({ mutationFn: (email: string) => unwrap(api.POST("/workspaces/{workspaceId}/privacy/search", { ...byWorkspace(workspaceId), body: { email } })) })
}

export function useExportPerson(workspaceId: string) {
  return useMutation({ mutationFn: (email: string) => unwrap(api.POST("/workspaces/{workspaceId}/privacy/export", { ...byWorkspace(workspaceId), body: { email } })) })
}

/** Deletes every response of one person for good. `confirm` repeats the address. */
export function useErasePerson(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (email: string) => unwrap(api.POST("/workspaces/{workspaceId}/privacy/erase", { ...byWorkspace(workspaceId), body: { email, confirm: email } })),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ["forms"] }), qc.invalidateQueries({ queryKey: queryKeys.forms(workspaceId) })]),
  })
}
