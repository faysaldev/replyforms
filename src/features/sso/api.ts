"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Sso = components["schemas"]["Sso"]
export type SsoConnection = NonNullable<Sso["connection"]>
export type SsoInput = Pick<SsoConnection, "entityId" | "ssoUrl" | "defaultRole" | "enabled" | "enforced"> & { certificates: string[] }

export function useSso() {
  const { workspace } = useWorkspace()
  return useQuery({ queryKey: queryKeys.sso(workspace.id), queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/sso", { params: { path: { workspaceId: workspace.id } } }))).sso })
}

export function useSaveSso() {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: SsoInput) => (await unwrap(api.PUT("/workspaces/{workspaceId}/sso", { params: { path: { workspaceId: workspace.id } }, body }))).sso,
    onSuccess: (sso) => qc.setQueryData(queryKeys.sso(workspace.id), sso),
  })
}

export function useDeleteSso() {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.DELETE("/workspaces/{workspaceId}/sso", { params: { path: { workspaceId: workspace.id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.sso(workspace.id) }),
  })
}

/** Where someone with this address signs in; null = with a password. */
export function useCompanySignIn() {
  return useMutation({ mutationFn: async (body: { email: string; next: string }) => (await unwrap(api.POST("/auth/saml/discover", { body }))).url })
}
