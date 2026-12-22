"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useWorkspace } from "@/features/workspaces/context"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"

type S = components["schemas"]
export type Approval = S["Approval"]
export type ApprovalFlow = S["ApprovalFlow"]
export type ApprovalStep = S["ApprovalStep"]
export type ApprovalLink = S["ApprovalLink"]
export type Decision = NonNullable<ApprovalLink["decision"]>
export type ApprovalFilter = "mine" | "pending" | "finished"

const byForm = (formId: string) => ({ params: { path: { formId } } })
const byResponse = (submissionId: string) => ({ params: { path: { submissionId } } })
const byId = (approvalId: string) => ({ params: { path: { approvalId } } })

export function useApprovalFlow(formId: string) {
  return useQuery({ queryKey: queryKeys.approvalFlow(formId), queryFn: async () => (await unwrap(api.GET("/forms/{formId}/approval-flow", byForm(formId)))).flow })
}

export function useSaveApprovalFlow(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: ApprovalFlow) => (await unwrap(api.PUT("/forms/{formId}/approval-flow", { ...byForm(formId), body }))).flow,
    onSuccess: (flow) => qc.setQueryData(queryKeys.approvalFlow(formId), flow),
  })
}

export function useApprovals(filter: ApprovalFilter) {
  const { workspace } = useWorkspace()
  return useInfiniteQuery({
    queryKey: queryKeys.approvalList(workspace.id, filter),
    queryFn: ({ pageParam }) => unwrap(api.GET("/workspaces/{workspaceId}/approvals", { params: { path: { workspaceId: workspace.id }, query: { filter, cursor: pageParam ?? undefined } } })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  })
}

export function useResponseApprovals(submissionId: string) {
  return useQuery({ queryKey: queryKeys.responseApprovals(submissionId), queryFn: async () => (await unwrap(api.GET("/submissions/{submissionId}/approvals", byResponse(submissionId)))).approvals })
}

/** Approvals also move the response to another stage. */
function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.approvals }),
      qc.invalidateQueries({ queryKey: ["submissions"] }),
      // Lists of responses, but not the forms themselves.
      qc.invalidateQueries({ predicate: ({ queryKey: [root, , part] }) => root === "forms" && part === "submissions" }),
    ])
}

export function useStartApproval(submissionId: string) {
  return useMutation({ mutationFn: () => unwrap(api.POST("/submissions/{submissionId}/approvals", byResponse(submissionId))), onSuccess: useRefresh() })
}

/** One answer for several approvals. */
export function useDecideMany() {
  const { workspace } = useWorkspace()
  return useMutation({
    mutationFn: (body: { ids: string[]; decision: Decision; comment: string }) => unwrap(api.POST("/workspaces/{workspaceId}/approvals/decide", { params: { path: { workspaceId: workspace.id } }, body })),
    onSettled: useRefresh(),
  })
}

export function useApprovalActions(approvalId: string) {
  const refresh = useRefresh()
  return {
    decide: useMutation({ mutationFn: (body: { decision: Decision; comment: string }) => unwrap(api.POST("/approvals/{approvalId}/decide", { ...byId(approvalId), body })), onSettled: refresh }),
    cancel: useMutation({ mutationFn: () => unwrap(api.POST("/approvals/{approvalId}/cancel", byId(approvalId))), onSettled: refresh }),
    remind: useMutation({ mutationFn: () => unwrap(api.POST("/approvals/{approvalId}/remind", byId(approvalId))) }),
  }
}

// ── emailed links: no account needed ──────────────────────────
export function useApprovalLink(requestId: string, token: string) {
  return useQuery({
    queryKey: queryKeys.approvalLink(requestId),
    queryFn: async () => (await unwrap(api.POST("/public/approvals/{requestId}/open", { params: { path: { requestId } }, body: { token } }))).request,
    retry: false,
  })
}

export function useDecideByLink(requestId: string, token: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { decision: Decision; comment: string }) => (await unwrap(api.POST("/public/approvals/{requestId}/decide", { params: { path: { requestId } }, body: { token, ...body } }))).request,
    onSuccess: (request) => qc.setQueryData(queryKeys.approvalLink(requestId), request),
    // Someone else may have been faster: show how it stands now.
    onError: () => void qc.invalidateQueries({ queryKey: queryKeys.approvalLink(requestId) }),
  })
}
