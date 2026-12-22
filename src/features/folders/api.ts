"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import type { Form } from "@/features/forms/types"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Folder = components["schemas"]["Folder"]
export type FormAccessList = components["schemas"]["FormAccessList"]
export type FormMemberRole = FormAccessList["members"][number]["role"]

const byForm = (formId: string) => ({ params: { path: { formId } } })

export function useFolders() {
  const { workspace } = useWorkspace()
  return useQuery({ queryKey: queryKeys.folders(workspace.id), queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/folders", { params: { path: { workspaceId: workspace.id } } }))).folders })
}

/** Folder counts and the list of forms change together. */
function useRefresh() {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: queryKeys.folders(workspace.id) }), qc.invalidateQueries({ queryKey: queryKeys.forms(workspace.id) })])
}

export function useSaveFolder() {
  const { workspace } = useWorkspace()
  const params = { path: { workspaceId: workspace.id } }
  return useMutation({
    /** Answers the new folder's id, or the renamed one's. */
    mutationFn: async ({ id, name }: { id?: string; name: string }) => {
      if (!id) return (await unwrap(api.POST("/workspaces/{workspaceId}/folders", { params, body: { name } }))).folder.id
      await unwrap(api.PATCH("/workspaces/{workspaceId}/folders/{folderId}", { params: { path: { ...params.path, folderId: id } }, body: { name } }))
      return id
    },
    onSuccess: useRefresh(),
  })
}

export function useDeleteFolder() {
  const { workspace } = useWorkspace()
  return useMutation({ mutationFn: (folderId: string) => unwrap(api.DELETE("/workspaces/{workspaceId}/folders/{folderId}", { params: { path: { workspaceId: workspace.id, folderId } } })), onSuccess: useRefresh() })
}

export function useMoveForm(formId: string) {
  const qc = useQueryClient()
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (folderId: string | null) => (await unwrap(api.PUT("/forms/{formId}/folder", { ...byForm(formId), body: { folderId } }))).form,
    onSuccess: (form) => {
      qc.setQueryData<Form>(queryKeys.form(formId), (old) => old && { ...old, folderId: form.folderId })
      return refresh()
    },
  })
}

export function useFormAccess(formId: string, enabled: boolean) {
  return useQuery({ queryKey: queryKeys.formAccess(formId), queryFn: async () => (await unwrap(api.GET("/forms/{formId}/access", byForm(formId)))).access, enabled })
}

export function useSaveFormAccess(formId: string) {
  const qc = useQueryClient()
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async (body: { restricted: boolean; members: { userId: string; role: FormMemberRole }[] }) => (await unwrap(api.PUT("/forms/{formId}/access", { ...byForm(formId), body }))).access,
    onSuccess: (access) => {
      qc.setQueryData(queryKeys.formAccess(formId), access)
      qc.setQueryData<Form>(queryKeys.form(formId), (old) => old && { ...old, restricted: access.restricted })
      return refresh()
    },
  })
}
