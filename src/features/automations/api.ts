"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

type S = components["schemas"]
export type Automation = S["Automation"]
export type AutomationAction = S["AutomationAction"]
export type AutomationTrigger = Automation["trigger"]
export type AutomationRun = S["AutomationRun"]
export type AutomationInput = Pick<Automation, "name" | "trigger" | "enabled" | "conditions" | "actions">

const byId = (automationId: string) => ({ params: { path: { automationId } } })

export function useFormAutomations(formId: string) {
  return useQuery({
    queryKey: queryKeys.formAutomations(formId),
    queryFn: async () => (await unwrap(api.GET("/forms/{formId}/automations", { params: { path: { formId } } }))).automations,
  })
}

export function useWorkspaceAutomations(workspaceId: string) {
  return useQuery({
    queryKey: queryKeys.workspaceAutomations(workspaceId),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/automations", { params: { path: { workspaceId } } }))).automations,
  })
}

/** Both the form's own list and the workspace's show the change. */
function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: queryKeys.automations })
}

export function useSaveAutomation(formId: string) {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, ...body }: AutomationInput & { id?: string }) =>
      id ? unwrap(api.PATCH("/automations/{automationId}", { ...byId(id), body })) : unwrap(api.POST("/forms/{formId}/automations", { params: { path: { formId } }, body })),
    onSuccess: refresh,
  })
}

export function useToggleAutomation() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => unwrap(api.PATCH("/automations/{automationId}", { ...byId(id), body: { enabled } })),
    onSettled: refresh,
  })
}

export function useDeleteAutomation() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (id: string) => unwrap(api.DELETE("/automations/{automationId}", byId(id))), onSuccess: refresh })
}

export function useAutomationRuns(id: string) {
  return useQuery({ queryKey: queryKeys.automationRuns(id), queryFn: async () => (await unwrap(api.GET("/automations/{automationId}/runs", byId(id)))).runs })
}
