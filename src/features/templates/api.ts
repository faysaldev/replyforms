"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type TemplateSummary = components["schemas"]["TemplateSummary"]

const path = (workspaceId: string) => ({ path: { workspaceId } })

export function useTemplates(workspaceId: string, q: string) {
  return useQuery({
    queryKey: queryKeys.templateList(workspaceId, q),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/templates", { params: { ...path(workspaceId), query: { q: q || undefined } } }))).templates,
    placeholderData: (previous) => previous,
  })
}

/** With its questions, for the preview. */
export function useTemplate(workspaceId: string, templateId: string | null) {
  return useQuery({
    queryKey: queryKeys.template(workspaceId, templateId ?? ""),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/templates/{templateId}", { params: { path: { workspaceId, templateId: templateId! } } }))).template,
    enabled: templateId !== null,
  })
}

export function useSaveTemplate(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { formId: string; name: string; description?: string | null }) =>
      unwrap(api.POST("/workspaces/{workspaceId}/templates", { params: path(workspaceId), body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.templates(workspaceId) }),
  })
}

export function useDeleteTemplate(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (templateId: string) => unwrap(api.DELETE("/workspaces/{workspaceId}/templates/{templateId}", { params: { path: { workspaceId, templateId } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.templates(workspaceId) }),
  })
}
