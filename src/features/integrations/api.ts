"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, apiUrl, unwrap } from "@/lib/api/client"
import type { components, operations } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

export type Integration = components["schemas"]["Integration"]
export type IntegrationType = Integration["type"]
type Body<K extends keyof operations> = operations[K] extends { requestBody: { content: { "application/json": infer B } } } ? B : never
export type WebhookInput = Body<"postFormsFormIdIntegrationsWebhooks">
export type ConnectInput = Body<"postFormsFormIdIntegrationsConnect">
export type IntegrationChanges = Body<"patchIntegrationsIntegrationId">
export type Delivery = components["schemas"]["Delivery"]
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
    mutationFn: (body: WebhookInput) => unwrap(api.POST("/forms/{formId}/integrations/webhooks", { params: { path: { formId } }, body })),
    onSuccess: refresh,
  })
}

/** Services connected with a link or a key. The server tries it before saving. */
export function useConnect(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: (body: ConnectInput) => unwrap(api.POST("/forms/{formId}/integrations/connect", { params: { path: { formId } }, body })),
    onSuccess: refresh,
  })
}

export function useUpdateIntegration(formId: string) {
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: ({ id, ...body }: IntegrationChanges & { id: string }) => unwrap(api.PATCH("/integrations/{integrationId}", { params: { path: { integrationId: id } }, body })),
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

/** What was sent, newest first. Kept for 30 days. */
export function useDeliveries(integrationId: string, failed: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.deliveries(integrationId, failed),
    queryFn: ({ pageParam }) =>
      unwrap(api.GET("/integrations/{integrationId}/deliveries", { params: { path: { integrationId }, query: { failed: failed ? "true" : undefined, cursor: pageParam } } })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}

export function useResendDelivery(formId: string, integrationId: string) {
  const qc = useQueryClient()
  const refresh = useRefresh(formId)
  return useMutation({
    mutationFn: (deliveryId: string) => unwrap(api.POST("/integrations/{integrationId}/deliveries/{deliveryId}/resend", { params: { path: { integrationId, deliveryId } } })),
    onSettled: () => Promise.all([refresh(), qc.invalidateQueries({ queryKey: ["integrations", integrationId, "deliveries"] })]),
  })
}

/** Full-page navigation to Google; refresh the session first so the API sees a valid cookie. */
export async function connectGoogle(formId: string, service: "sheets" | "calendar") {
  await api.GET("/users/me")
  window.location.assign(apiUrl(`/forms/${formId}/integrations/google/connect?service=${service}`))
}
