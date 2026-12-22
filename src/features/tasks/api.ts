"use client"

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import type { components, paths } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Task = components["schemas"]["Task"]
export type TaskType = Task["type"]
type Body<P extends keyof paths, M extends "post" | "patch"> = paths[P] extends { [K in M]: { requestBody?: { content: { "application/json": infer B } } } } ? B : never
export type CreateTask = Body<"/workspaces/{workspaceId}/tasks", "post">
export type TaskChange = Body<"/tasks/{taskId}", "patch">
export interface TaskFilters {
  view?: "open" | "overdue" | "done"
  assignee?: string
  leadId?: string
  submissionId?: string
  q?: string
}

export function useTasks(filters: TaskFilters) {
  const { workspace } = useWorkspace()
  return useInfiniteQuery({
    queryKey: queryKeys.taskList(workspace.id, filters),
    queryFn: ({ pageParam }) => unwrap(api.GET("/workspaces/{workspaceId}/tasks", { params: { path: { workspaceId: workspace.id }, query: { ...filters, page: pageParam } } })),
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage,
    placeholderData: (previous) => previous,
  })
}

/** Counts of open tasks show on contacts and responses too. */
function useRefresh() {
  const { workspace } = useWorkspace()
  const qc = useQueryClient()
  return () =>
    Promise.all([queryKeys.tasks(workspace.id), queryKeys.leads(workspace.id), ["leads"], ["submissions"]].map((queryKey) => qc.invalidateQueries({ queryKey })))
}

export function useSaveTask() {
  const { workspace } = useWorkspace()
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, ...body }: CreateTask & { id?: string }) => {
      if (!id) return unwrap(api.POST("/workspaces/{workspaceId}/tasks", { params: { path: { workspaceId: workspace.id } }, body }))
      // What a task belongs to can't change later.
      return unwrap(api.PATCH("/tasks/{taskId}", { params: { path: { taskId: id } }, body: { ...body, leadId: undefined, submissionId: undefined } as Omit<CreateTask, "leadId" | "submissionId"> }))
    },
    onSuccess: refresh,
  })
}

export function useTickTask() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: ({ id, done }: { id: string; done: boolean }) => unwrap(api.PATCH("/tasks/{taskId}", { params: { path: { taskId: id } }, body: { done } })), onSettled: refresh })
}

export function useDeleteTask() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (id: string) => unwrap(api.DELETE("/tasks/{taskId}", { params: { path: { taskId: id } } })), onSuccess: refresh })
}
