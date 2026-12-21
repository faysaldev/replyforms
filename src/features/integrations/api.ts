"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, apiUrl, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Integration = components["schemas"]["Integration"]
export type DeliveryResult = components["schemas"]["DeliveryResult"]

export function useIntegrations(formId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.integrations(formId),
    queryFn: async () => (await unwrap(api.GET("/forms/{formId}/integrations", { params: { path: { formId } } }))).integrations,
    enabled,
  })
}

function useRefresh(formId: string) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: queryKeys.integrations(formId) })
}

export function useCreateWebhook(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: (body: { url: string; name?: string }) => unwrap(api.POST("/forms/{formId}/integrations/webhooks", { params: { path: { formId } }, body })),
    onSuccess: refresh,
  })
}

export function useUpdateIntegration(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; enabled?: boolean; url?: string; name?: string }) =>
      unwrap(api.PATCH("/integrations/{integrationId}", { params: { path: { integrationId: id } }, body })),
    onSuccess: refresh,
  })
}

export function useDeleteIntegration(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE("/integrations/{integrationId}", { params: { path: { integrationId: id } } })),
    onSuccess: refresh,
  })
}

export function useTestIntegration(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST("/integrations/{integrationId}/test", { params: { path: { integrationId: id } } })),
    onSettled: refresh,
  })
}

export function useRotateSecret(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST("/integrations/{integrationId}/rotate-secret", { params: { path: { integrationId: id } } })),
    onSuccess: refresh,
  })
}

/** Full-page navigation to Google; refresh the session first so the API sees a valid cookie. */
export async function connectGoogleSheets(formId: string) {
  await api.GET("/users/me")
  window.location.assign(apiUrl(`/forms/${formId}/integrations/google/connect`))
}
