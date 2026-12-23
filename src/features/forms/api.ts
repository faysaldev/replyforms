"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import { queryKeys } from "@/lib/query-keys"
import type { Form, FormDefinition } from "./types"

export type ListStatus = "active" | "draft" | "published" | "closed" | "archived"

const byForm = (formId: string) => ({ params: { path: { formId } } })

/** The lists of forms, and how many are in each folder. */
function refreshLists(qc: QueryClient, workspaceId: string) {
  void qc.invalidateQueries({ queryKey: queryKeys.forms(workspaceId) })
  void qc.invalidateQueries({ queryKey: queryKeys.folders(workspaceId) })
}

/** After any change to one form: refresh what lists it and seed the detail cache. */
function syncForm(qc: QueryClient, form: Form) {
  qc.setQueryData(queryKeys.form(form.id), form)
  refreshLists(qc, form.workspaceId)
}

export function useForms(workspaceId: string, filters: { status: ListStatus; q: string; folder?: string }) {
  return useInfiniteQuery({
    queryKey: queryKeys.formList(workspaceId, filters),
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET("/workspaces/{workspaceId}/forms", {
          params: {
            path: { workspaceId },
            query: { status: filters.status, q: filters.q || undefined, folderId: filters.folder, cursor: pageParam ?? undefined, limit: 20 },
          },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (previous) => previous, // keep rows on screen while a new search loads
  })
}

export function useForm(formId: string) {
  return useQuery({
    queryKey: queryKeys.form(formId),
    queryFn: async () => (await unwrap(api.GET("/forms/{formId}", byForm(formId)))).form,
    // The builder owns the draft while open; never clobber it with a background refetch.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

export function useCreateForm(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { title?: string; type?: string | null; templateId?: string; folderId?: string }) =>
      unwrap(api.POST("/workspaces/{workspaceId}/forms", { params: { path: { workspaceId } }, body })),
    onSuccess: ({ form }) => syncForm(qc, form),
  })
}

/** What every edit changes. A draft saved here meanwhile is newer than what the server compared. */
const editOf = (form: Form, old: Form) => ({
  updatedAt: form.updatedAt,
  updatedBy: form.updatedBy,
  hasUnpublishedChanges: form.hasUnpublishedChanges || (form.revision < old.revision && old.hasUnpublishedChanges),
})

/** Changes to one form that must reach the server in the order they were made: a title typed right before "Publish" is part of it. */
const inOrder = (formId: string) => ({ id: `form:${formId}` })

export function useUpdateFormMeta(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    scope: inOrder(formId),
    mutationFn: (body: { title?: string; description?: string | null; type?: string | null }) =>
      unwrap(api.PATCH("/forms/{formId}", { ...byForm(formId), body })),
    // Only take the metadata: the draft schema in the builder store is newer than the server's.
    onSuccess: ({ form }) => {
      qc.setQueryData<Form>(queryKeys.form(formId), (old) => (old ? { ...old, title: form.title, description: form.description, type: form.type, ...editOf(form, old) } : form))
      void qc.invalidateQueries({ queryKey: queryKeys.forms(form.workspaceId) })
    },
  })
}

export type FormSettings = Form["settings"]

export function useUpdateFormSettings(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (settings: FormSettings) => (await unwrap(api.PUT("/forms/{formId}/settings", { ...byForm(formId), body: settings }))).form,
    // Keep the local draft: only take settings and metadata from the response.
    onSuccess: (form) =>
      qc.setQueryData<Form>(queryKeys.form(formId), (old) => (old ? { ...old, settings: form.settings, updatedAt: form.updatedAt, updatedBy: form.updatedBy } : form)),
  })
}

/** Saves a design: live at once, or (`later`) kept until it or the form is published. A null draft drops it. */
export function useUpdateFormTheme(formId: string) {
  const qc = useQueryClient()
  const at = byForm(formId)
  return useMutation({
    scope: inOrder(formId),
    mutationFn: async ({ theme, later }: { theme: Form["theme"]; later: boolean } | { theme: null; later: true }) => {
      if (theme === null) return (await unwrap(api.DELETE("/forms/{formId}/theme/draft", at))).form
      return (await unwrap(later ? api.PUT("/forms/{formId}/theme/draft", { ...at, body: theme }) : api.PUT("/forms/{formId}/theme", { ...at, body: theme }))).form
    },
    onSuccess: (form) => qc.setQueryData<Form>(queryKeys.form(formId), (old) => (old ? { ...old, theme: form.theme, draftTheme: form.draftTheme, ...editOf(form, old) } : form)),
  })
}

/** The live form's address for trying it: responses sent there are marked as tests. */
export const useTestLink = (formId: string) => useMutation({ mutationFn: async () => (await unwrap(api.POST("/forms/{formId}/test-link", byForm(formId)))).url })

/** Password respondents need to open the form; null removes it. */
export function useUpdateFormPassword(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (password: string | null) => (await unwrap(api.PUT("/forms/{formId}/password", { ...byForm(formId), body: { password } }))).form,
    onSuccess: (form) => qc.setQueryData<Form>(queryKeys.form(formId), (old) => (old ? { ...old, hasPassword: form.hasPassword, updatedAt: form.updatedAt, updatedBy: form.updatedBy } : form)),
  })
}

/** Uploads an image (logo, option picture, link preview) straight to storage; resolves with its file id. */
export async function uploadAsset(workspaceId: string, file: File): Promise<string> {
  const params = { path: { workspaceId } }
  const ticket = await unwrap(api.POST("/workspaces/{workspaceId}/assets", { params, body: { fileName: file.name, contentType: file.type, size: file.size } }))
  const res = await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: file })
  if (!res.ok) throw new Error(`Upload failed (${res.status})`)
  // The server checks what really arrived before anything can use it.
  await unwrap(api.POST("/workspaces/{workspaceId}/assets/{fileId}/confirm", { params: { path: { workspaceId, fileId: ticket.uploadId } } }))
  return ticket.uploadId
}

/** Not a hook: the autosave controller calls it directly so it can serialise requests. */
export function saveDraft(formId: string, schema: FormDefinition, baseRevision: number) {
  return unwrap(api.PATCH("/forms/{formId}/draft", { ...byForm(formId), body: { schema, baseRevision } }))
}

function useFormAction(path: "/forms/{formId}/unpublish" | "/forms/{formId}/archive" | "/forms/{formId}/unarchive") {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (formId: string) => (await unwrap(api.POST(path, byForm(formId)))).form,
    onSuccess: (form) => syncForm(qc, form),
  })
}

/** Publishing also adds a version to the history. */
export function usePublishForm(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    scope: inOrder(formId),
    mutationFn: async () => (await unwrap(api.POST("/forms/{formId}/publish", byForm(formId)))).form,
    onSuccess: (form) => {
      syncForm(qc, form)
      void qc.invalidateQueries({ queryKey: queryKeys.formVersions(form.id) })
    },
  })
}
export const useUnpublishForm = () => useFormAction("/forms/{formId}/unpublish")
export const useArchiveForm = () => useFormAction("/forms/{formId}/archive")
export const useUnarchiveForm = () => useFormAction("/forms/{formId}/unarchive")

export function useDuplicateForm() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (formId: string) => (await unwrap(api.POST("/forms/{formId}/duplicate", byForm(formId)))).form,
    onSuccess: (form) => syncForm(qc, form),
  })
}

export function useDeleteForm(workspaceId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (formId: string) => unwrap(api.DELETE("/forms/{formId}", byForm(formId))),
    onSuccess: (_data, formId) => {
      qc.removeQueries({ queryKey: queryKeys.form(formId) })
      refreshLists(qc, workspaceId)
    },
  })
}

export function useFormVersions(formId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.formVersions(formId),
    queryFn: async () => (await unwrap(api.GET("/forms/{formId}/versions", byForm(formId)))).versions,
    enabled,
    staleTime: 0, // publishing adds one, here or in a teammate's window
  })
}

export function useRestoreVersion(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    scope: inOrder(formId),
    mutationFn: async (version: number) =>
      (await unwrap(api.POST("/forms/{formId}/versions/{version}/restore", { params: { path: { formId, version: String(version) } } }))).form,
    onSuccess: (form) => syncForm(qc, form),
  })
}
