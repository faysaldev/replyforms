"use client"

import { useInfiniteQuery } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { components, operations } from "@/lib/api/schema"
import { fileNameOf, saveBlob } from "@/lib/download"
import { queryKeys } from "@/lib/query-keys"

export type AuditEntry = components["schemas"]["AuditEntry"]
export type AuditFilters = NonNullable<operations["getWorkspacesWorkspaceIdAuditlogExportcsv"]["parameters"]["query"]>
export type AuditArea = NonNullable<AuditFilters["area"]>

export function useAuditLog(filters: AuditFilters, enabled = true) {
  const { workspace } = useWorkspace()
  return useInfiniteQuery({
    queryKey: queryKeys.audit(workspace.id, filters),
    queryFn: ({ pageParam }) => unwrap(api.GET("/workspaces/{workspaceId}/audit-log", { params: { path: { workspaceId: workspace.id }, query: { ...filters, cursor: pageParam ?? undefined } } })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (previous) => previous,
    staleTime: 0,
    enabled,
  })
}

export async function downloadAuditLog(workspaceId: string, filters: AuditFilters) {
  const { data, error, response } = await api.GET("/workspaces/{workspaceId}/audit-log/export.csv", { params: { path: { workspaceId }, query: filters }, parseAs: "blob" })
  if (error !== undefined || !data) throw ApiError.from(error, response.status)
  saveBlob(data as unknown as Blob, fileNameOf(response, "audit-log.csv"))
}
