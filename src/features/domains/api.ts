"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Domain = components["schemas"]["Domain"]

/** People can use it: proven, and for forms also pointing here. */
export const isReady = (d: Domain) => d.verified && (d.kind === "EMAIL" || d.pointsHere)

export function useDomains(kind: Domain["kind"]) {
  const { workspace } = useWorkspace()
  return useQuery({
    queryKey: queryKeys.domains(workspace.id),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/domains", { params: { path: { workspaceId: workspace.id } } }))).domains,
    select: (domains) => domains.filter((d) => d.kind === kind),
  })
}

export function useDomainActions() {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  const key = queryKeys.domains(workspace.id)
  const byId = (domainId: string) => ({ params: { path: { workspaceId: workspace.id, domainId } } })
  const put = (domain: Domain) => qc.setQueryData<Domain[]>(key, (list = []) => (list.some((d) => d.id === domain.id) ? list.map((d) => (d.id === domain.id ? domain : d)) : [...list, domain]))
  return {
    add: useMutation({ mutationFn: async (body: { host: string; kind: Domain["kind"] }) => (await unwrap(api.POST("/workspaces/{workspaceId}/domains", { params: { path: { workspaceId: workspace.id } }, body }))).domain, onSuccess: put }),
    check: useMutation({ mutationFn: async (id: string) => (await unwrap(api.POST("/workspaces/{workspaceId}/domains/{domainId}/check", byId(id)))).domain, onSuccess: put }),
    remove: useMutation({ mutationFn: (id: string) => unwrap(api.DELETE("/workspaces/{workspaceId}/domains/{domainId}", byId(id))), onSuccess: () => qc.invalidateQueries({ queryKey: key }) }),
    addPage: useMutation({
      mutationFn: async ({ domainId, ...body }: { domainId: string; formId: string; path: string }) => (await unwrap(api.POST("/workspaces/{workspaceId}/domains/{domainId}/pages", { ...byId(domainId), body }))).domain,
      onSuccess: put,
    }),
    removePage: useMutation({
      mutationFn: async ({ domainId, pageId }: { domainId: string; pageId: string }) =>
        (await unwrap(api.DELETE("/workspaces/{workspaceId}/domains/{domainId}/pages/{pageId}", { params: { path: { workspaceId: workspace.id, domainId, pageId } } }))).domain,
      onSuccess: put,
    }),
  }
}
