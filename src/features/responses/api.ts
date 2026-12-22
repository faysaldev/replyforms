"use client"

import { useInfiniteQuery, useMutation, useQuery, type QueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import { fileNameOf, saveBlob } from "@/lib/download"
import { queryKeys } from "@/lib/query-keys"
import type { ResponseFilters } from "./types"

const clean = (f: ResponseFilters): ResponseFilters => ({
  status: f.status,
  from: f.from || undefined,
  to: f.to || undefined,
  q: f.q || undefined,
  stage: f.stage,
  tag: f.tag || undefined,
  assignee: f.assignee || undefined,
  source: f.source || undefined,
})

export function useSubmissions(formId: string, filters: ResponseFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.submissionList(formId, filters),
    queryFn: ({ pageParam }) =>
      unwrap(api.GET("/forms/{formId}/submissions", { params: { path: { formId }, query: { ...clean(filters), cursor: pageParam ?? undefined, limit: 50 } } })),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (prev) => prev,
  })
}

export function useSubmission(id: string | null) {
  return useQuery({
    queryKey: queryKeys.submission(id ?? ""),
    queryFn: () => unwrap(api.GET("/submissions/{submissionId}", { params: { path: { submissionId: id! } } })),
    enabled: id !== null,
  })
}

/** The newest responses of all forms, for the start page. */
export function useRecentResponses(workspaceId: string) {
  return useQuery({
    queryKey: queryKeys.recentResponses(workspaceId),
    queryFn: async () => (await unwrap(api.GET("/workspaces/{workspaceId}/responses", { params: { path: { workspaceId }, query: { limit: 5 } } }))).responses,
    staleTime: 0,
  })
}

/** How many complete, unfinished and spam responses there are right now (never served from an old cache). */
export function useSubmissionCounts(formId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.submissionCounts(formId),
    queryFn: () => unwrap(api.GET("/forms/{formId}/submissions/counts", { params: { path: { formId } } })),
    enabled,
    staleTime: 0,
  })
}

/** After responses change: refresh this form's lists, counts and insights, and the counts in form lists. */
export async function invalidateResponses(qc: QueryClient, formId: string) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.submissions(formId) }),
    qc.invalidateQueries({ queryKey: ["submissions"] }),
    qc.invalidateQueries({ queryKey: ["forms", formId, "analytics"] }),
    qc.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "workspaces" && queryKey[2] === "forms" }),
  ])
}

/** Opens a short-lived signed link to a respondent's file. */
export async function openFile(fileId: string) {
  const { url } = await unwrap(api.GET("/files/{fileId}/url", { params: { path: { fileId } } }))
  window.open(url, "_blank", "noopener")
}

/** A short-lived link that shows an image in the page. */
export function useFilePreview(fileId: string) {
  return useQuery({
    queryKey: queryKeys.filePreview(fileId),
    queryFn: async () => (await unwrap(api.GET("/files/{fileId}/url", { params: { path: { fileId }, query: { preview: "true" } } }))).url,
    staleTime: 4 * 60 * 1000, // the link works for 5 minutes
  })
}

export type CsvResult = { kind: "downloaded"; rows: number } | { kind: "too-large"; message: string }

/**
 * Downloads the CSV through the API client (so an expired access token is refreshed first),
 * then saves it with the server's file name. 413 → caller offers a background export.
 */
export async function downloadCsv(formId: string, filters: ResponseFilters): Promise<CsvResult> {
  const { data, error, response } = await api.GET("/forms/{formId}/submissions/export.csv", {
    params: { path: { formId }, query: clean(filters) },
    parseAs: "blob",
  })
  if (response.status === 413) return { kind: "too-large", message: ApiError.from(error, 413).message }
  if (error !== undefined || !data) throw ApiError.from(error, response.status)
  saveBlob(data as Blob, fileNameOf(response, "responses.csv"))
  return { kind: "downloaded", rows: Number(response.headers.get("x-total-count") ?? 0) }
}

/** One response as a PDF: our layout, or the workspace's own form filled in. */
export async function downloadPdf(submissionId: string, variant: "standard" | "filled") {
  const { data, error, response } = await api.GET("/submissions/{submissionId}/pdf", { params: { path: { submissionId }, query: { variant } }, parseAs: "blob" })
  if (error !== undefined || !data) throw ApiError.from(error, response.status)
  saveBlob(data as unknown as Blob, fileNameOf(response, "response.pdf"))
}

export interface ExportRequest {
  filters: ResponseFilters
  /** pdf: one file per response, in a ZIP. */
  format: "csv" | "pdf"
  ids?: string[]
}

export function useStartExport(formId: string) {
  return useMutation({
    mutationFn: ({ filters, format, ids }: ExportRequest) =>
      unwrap(api.POST("/forms/{formId}/exports", { params: { path: { formId } }, body: { ...clean(filters), format, ids } })),
  })
}

/** Polls a background export every 2 s until it is done or failed. */
export function useExportJob(jobId: string | null) {
  return useQuery({
    queryKey: queryKeys.exportJob(jobId ?? ""),
    queryFn: () => unwrap(api.GET("/exports/{jobId}", { params: { path: { jobId: jobId! } } })),
    enabled: jobId !== null,
    refetchInterval: (q) => (q.state.data?.status === "done" || q.state.data?.status === "failed" ? false : 2000),
  })
}
