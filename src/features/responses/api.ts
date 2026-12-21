"use client"

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import { queryKeys } from "@/lib/query-keys"
import type { ResponseFilters } from "./types"

const clean = (f: ResponseFilters) => ({ status: f.status, from: f.from || undefined, to: f.to || undefined, q: f.q || undefined })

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

function useInvalidateResponses(formId: string) {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: queryKeys.submissions(formId) })
    void qc.invalidateQueries({ queryKey: ["forms", formId, "analytics"] })
    void qc.invalidateQueries({ queryKey: queryKeys.forms("") }) // response counts in lists
  }
}

export function useSetSubmissionStatus(formId: string) {
  const invalidate = useInvalidateResponses(formId)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "COMPLETE" | "SPAM" }) =>
      unwrap(api.PATCH("/submissions/{submissionId}", { params: { path: { submissionId: id } }, body: { status } })),
    onSuccess: (_d, { id }) => {
      void qc.invalidateQueries({ queryKey: queryKeys.submission(id) })
      invalidate()
    },
  })
}

export function useDeleteSubmission(formId: string) {
  const invalidate = useInvalidateResponses(formId)
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE("/submissions/{submissionId}", { params: { path: { submissionId: id } } })),
    onSuccess: invalidate,
  })
}

export function useBulkSubmissions(formId: string) {
  const invalidate = useInvalidateResponses(formId)
  return useMutation({
    mutationFn: (body: { ids: string[]; action: "delete" | "spam" | "not_spam" }) =>
      unwrap(api.POST("/forms/{formId}/submissions/bulk", { params: { path: { formId } }, body })),
    onSuccess: invalidate,
  })
}

/** Opens a short-lived signed link to a respondent's file. */
export async function openFile(fileId: string) {
  const { url } = await unwrap(api.GET("/files/{fileId}/url", { params: { path: { fileId } } }))
  window.open(url, "_blank", "noopener")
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
  const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "responses.csv"
  const href = URL.createObjectURL(data as Blob)
  const a = Object.assign(document.createElement("a"), { href, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
  return { kind: "downloaded", rows: Number(response.headers.get("x-total-count") ?? 0) }
}

export function useStartExport(formId: string) {
  return useMutation({
    mutationFn: (filters: ResponseFilters) => unwrap(api.POST("/forms/{formId}/exports", { params: { path: { formId } }, body: clean(filters) })),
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
