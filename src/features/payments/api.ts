"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type PaymentState = components["schemas"]["PaymentState"]

const byWorkspace = (workspaceId: string) => ({ params: { path: { workspaceId } } })

export function useStripe(workspaceId: string, enabled = true) {
  return useQuery({ enabled, queryKey: queryKeys.stripe(workspaceId), queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/stripe", byWorkspace(workspaceId)))).connection })
}

export function useConnectStripe(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (secretKey: string) => (await unwrap(api.PUT("/workspaces/{workspaceId}/stripe", { ...byWorkspace(workspaceId), body: { secretKey } }))).connection,
    onSuccess: (connection) => qc.setQueryData(queryKeys.stripe(workspaceId), connection),
  })
}

export function useDisconnectStripe(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => unwrap(api.DELETE("/workspaces/{workspaceId}/stripe", byWorkspace(workspaceId))), onSuccess: () => qc.setQueryData(queryKeys.stripe(workspaceId), null) })
}
