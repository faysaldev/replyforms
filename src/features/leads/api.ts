"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { components, paths } from "@/lib/api/schema"
import { fileNameOf, saveBlob } from "@/lib/download"
import { queryKeys } from "@/lib/query-keys"
import type { Lead, LeadFilters, LeadStage } from "./types"

type Body<P extends keyof paths, M extends "post" | "patch"> = paths[P] extends { [K in M]: { requestBody?: { content: { "application/json": infer B } } } } ? B : never
export type CreateLead = Body<"/workspaces/{workspaceId}/leads", "post">
export type LeadChange = Body<"/leads/{leadId}", "patch">
export type BulkLeads = Body<"/workspaces/{workspaceId}/leads/bulk", "post">
type Board = components["schemas"]["LeadBoard"]

const byId = (leadId: string) => ({ params: { path: { leadId } } })

export function useLeads(filters: LeadFilters, enabled = true) {
  const { workspace } = useWorkspace()
  return useInfiniteQuery({
    queryKey: queryKeys.leadList(workspace.id, filters),
    queryFn: ({ pageParam }) => unwrap(api.GET("/workspaces/{workspaceId}/leads", { params: { path: { workspaceId: workspace.id }, query: { ...filters, cursor: pageParam ?? undefined, limit: 50 } } })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (previous) => previous,
    enabled,
  })
}

export function useLeadBoard(filters: LeadFilters, enabled: boolean) {
  const { workspace } = useWorkspace()
  return useQuery({
    queryKey: queryKeys.leadBoard(workspace.id, filters),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/leads/board", { params: { path: { workspaceId: workspace.id }, query: filters } }))).columns,
    placeholderData: (previous) => previous,
    enabled,
  })
}

export function useLeadTags() {
  const { workspace } = useWorkspace()
  return useQuery({ queryKey: queryKeys.leadTags(workspace.id), queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/leads/tags", { params: { path: { workspaceId: workspace.id } } }))).tags })
}

export function useLead(id: string | null) {
  return useQuery({ queryKey: queryKeys.lead(id ?? ""), queryFn: () => unwrap(api.GET("/leads/{leadId}", byId(id!))), enabled: id !== null })
}

/** Lists, the board and open contacts all show the change. */
function useRefresh() {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: queryKeys.leads(workspace.id) }), qc.invalidateQueries({ queryKey: ["leads"] })])
}

export function useCreateLead() {
  const { workspace } = useWorkspace()
  return useMutation({ mutationFn: (body: CreateLead) => unwrap(api.POST("/workspaces/{workspaceId}/leads", { params: { path: { workspaceId: workspace.id } }, body })), onSuccess: useRefresh() })
}

export function useUpdateLead() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: ({ id, ...body }: LeadChange & { id: string }) => unwrap(api.PATCH("/leads/{leadId}", { ...byId(id), body })), onSettled: refresh })
}

/** Moves a card at once; the server's answer puts it right if that failed. */
export function useMoveLead(filters: LeadFilters) {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  const update = useUpdateLead()
  return (lead: Lead, stage: LeadStage, onError: (e: unknown) => void) => {
    qc.setQueryData<Board["columns"]>(queryKeys.leadBoard(workspace.id, filters), (columns) =>
      columns?.map((c) =>
        c.stage === stage ? { ...c, total: c.total + 1, leads: [{ ...lead, stage }, ...c.leads] } : c.stage === lead.stage ? { ...c, total: c.total - 1, leads: c.leads.filter((l) => l.id !== lead.id) } : c,
      ),
    )
    update.mutate({ id: lead.id, stage }, { onError })
  }
}

export function useDeleteLead() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (id: string) => unwrap(api.DELETE("/leads/{leadId}", byId(id))), onSuccess: refresh })
}

export function useBulkLeads() {
  const { workspace } = useWorkspace()
  const refresh = useRefresh()
  return useMutation({ mutationFn: (body: BulkLeads) => unwrap(api.POST("/workspaces/{workspaceId}/leads/bulk", { params: { path: { workspaceId: workspace.id } }, body })), onSuccess: refresh })
}

export function useImportLeads() {
  const { workspace } = useWorkspace()
  const refresh = useRefresh()
  return useMutation({ mutationFn: (formId: string) => unwrap(api.POST("/workspaces/{workspaceId}/leads/import", { params: { path: { workspaceId: workspace.id } }, body: { formId } })), onSuccess: refresh })
}

export function useLeadNotes(leadId: string) {
  const refresh = useRefresh()
  return {
    add: useMutation({ mutationFn: (body: string) => unwrap(api.POST("/leads/{leadId}/notes", { ...byId(leadId), body: { body } })), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (noteId: string) => unwrap(api.DELETE("/leads/{leadId}/notes/{noteId}", { params: { path: { leadId, noteId } } })), onSuccess: refresh }),
  }
}

/** "Add to contacts" on a response. */
export function useLeadFromResponse(submissionId: string) {
  const refresh = useRefresh()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { name?: string; email?: string }) => (await unwrap(api.POST("/submissions/{submissionId}/lead", { params: { path: { submissionId } }, body }))).lead,
    onSuccess: () => Promise.all([refresh(), qc.invalidateQueries({ queryKey: queryKeys.submission(submissionId) })]),
  })
}

export async function downloadLeads(workspaceId: string, filters: LeadFilters) {
  const { data, error, response } = await api.GET("/workspaces/{workspaceId}/leads/export.csv", { params: { path: { workspaceId }, query: filters }, parseAs: "blob" })
  if (error !== undefined || !data) throw ApiError.from(error, response.status)
  saveBlob(data as unknown as Blob, fileNameOf(response, "contacts.csv"))
}
