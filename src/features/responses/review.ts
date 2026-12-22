"use client"

import { useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query"
import { api, unwrap } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"
import { queryKeys } from "@/lib/query-keys"
import type { Layout, ResponseFilters, SavedView, Submission, SubmissionNote } from "./types"

type ListPage = { submissions: Submission[]; total: number }
type Detail = { submission: Submission }
export type Person = components["schemas"]["Person"]

const byForm = (formId: string) => ({ params: { path: { formId } } })
const bySubmission = (submissionId: string) => ({ params: { path: { submissionId } } })

/**
 * Shows a change to some responses in every cached list. Lists of one stage (the board's
 * columns) also gain or lose the responses that moved.
 */
export function patchResponses(qc: QueryClient, formId: string, ids: ReadonlySet<string>, change: (s: Submission) => Submission) {
  const lists = qc.getQueriesData<InfiniteData<ListPage>>({ queryKey: [...queryKeys.submissions(formId), "list"] })
  for (const [key, data] of lists) {
    if (!data) continue
    const { stage, ...rest } = key.at(-1) as ResponseFilters
    const fits = (s: Submission) => !stage || s.stage === stage
    const had = data.pages.flatMap((p) => p.submissions)
    const leaving = had.filter((s) => ids.has(s.id) && !fits(change(s))).length
    // Arrives from the other columns of the same board only.
    const sameBoard = (other: ResponseFilters) => JSON.stringify({ ...other, stage: undefined }) === JSON.stringify({ ...rest, stage: undefined })
    const arriving = stage
      ? lists
          .filter(([k]) => sameBoard(k.at(-1) as ResponseFilters))
          .flatMap(([, d]) => d?.pages.flatMap((p) => p.submissions) ?? [])
          .filter((s, i, all) => ids.has(s.id) && all.findIndex((x) => x.id === s.id) === i && fits(change(s)) && !had.some((h) => h.id === s.id))
          .map(change)
      : []
    qc.setQueryData<InfiniteData<ListPage>>(key, {
      ...data,
      pages: data.pages.map((p, i) => ({
        ...p,
        total: p.total - leaving + arriving.length,
        submissions: [...(i === 0 ? arriving : []), ...p.submissions.map((s) => (ids.has(s.id) ? change(s) : s)).filter((s) => !ids.has(s.id) || fits(s))],
      })),
    })
  }
  for (const id of ids) qc.setQueryData<Detail>(queryKeys.submission(id), (d) => (d ? { ...d, submission: change(d.submission) } : d))
}

const refresh = (qc: QueryClient, formId: string, ids: string[]) =>
  Promise.all([qc.invalidateQueries({ queryKey: queryKeys.submissions(formId) }), ...ids.map((id) => qc.invalidateQueries({ queryKey: queryKeys.submission(id), exact: true }))])

export interface ReviewChange {
  stage?: Submission["stage"]
  tags?: string[]
  /** null = nobody. */
  assignee?: Person | null
}

/** Stage, tags or assignee of one response; shown before the server answers. */
export function useReview(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: ReviewChange }) =>
      unwrap(
        api.PATCH("/submissions/{submissionId}/review", {
          ...bySubmission(id),
          body: { stage: change.stage, tags: change.tags, assigneeId: change.assignee === undefined ? undefined : (change.assignee?.id ?? null) },
        }),
      ),
    onMutate: async ({ id, change }) => {
      await Promise.all([qc.cancelQueries({ queryKey: queryKeys.submissions(formId) }), qc.cancelQueries({ queryKey: queryKeys.submission(id), exact: true })])
      const defined = Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined))
      patchResponses(qc, formId, new Set([id]), (s) => ({ ...s, ...defined }))
    },
    onSettled: (_d, _e, { id }) => refresh(qc, formId, [id]),
  })
}

export interface BulkReview {
  ids: string[]
  stage?: Submission["stage"]
  addTags?: string[]
  removeTags?: string[]
  assigneeId?: string | null
}

export function useBulkReview(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: BulkReview) => unwrap(api.POST("/forms/{formId}/submissions/bulk-review", { ...byForm(formId), body })),
    onSettled: (_d, _e, { ids }) => refresh(qc, formId, ids),
  })
}

/** Tags in use on this form, most used first. */
export function useResponseTags(formId: string) {
  return useQuery({ queryKey: queryKeys.tags(formId), queryFn: async () => (await unwrap(api.GET("/forms/{formId}/submissions/tags", byForm(formId)))).tags })
}

/** Where this form's responses came from, most common first. */
export function useResponseSources(formId: string) {
  return useQuery({ queryKey: queryKeys.sources(formId), queryFn: async () => (await unwrap(api.GET("/forms/{formId}/submissions/sources", byForm(formId)))).sources })
}

export function useNotes(submissionId: string) {
  return useQuery({ queryKey: queryKeys.notes(submissionId), queryFn: async () => (await unwrap(api.GET("/submissions/{submissionId}/notes", bySubmission(submissionId)))).notes })
}

export function useAddNote(formId: string, submissionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: string) => (await unwrap(api.POST("/submissions/{submissionId}/notes", { ...bySubmission(submissionId), body: { body } }))).note,
    onSuccess: (note) => {
      qc.setQueryData<SubmissionNote[]>(queryKeys.notes(submissionId), (list = []) => [...list, note])
      patchResponses(qc, formId, new Set([submissionId]), (s) => ({ ...s, noteCount: s.noteCount + 1 }))
    },
  })
}

export function useDeleteNote(formId: string, submissionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (noteId: string) => unwrap(api.DELETE("/submissions/{submissionId}/notes/{noteId}", { params: { path: { submissionId, noteId } } })),
    onSuccess: (_d, noteId) => {
      qc.setQueryData<SubmissionNote[]>(queryKeys.notes(submissionId), (list) => list?.filter((n) => n.id !== noteId))
      patchResponses(qc, formId, new Set([submissionId]), (s) => ({ ...s, noteCount: Math.max(0, s.noteCount - 1) }))
    },
  })
}

export function useSavedViews(formId: string) {
  return useQuery({ queryKey: queryKeys.views(formId), queryFn: async () => (await unwrap(api.GET("/forms/{formId}/views", byForm(formId)))).views })
}

interface ViewInput {
  name: string
  /** false = only for whoever made it. */
  shared: boolean
  layout: Layout
  filters: ResponseFilters
}

/** Creates a view, or replaces the one with this id. */
export function useSaveView(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: ViewInput & { id?: string }) =>
      (id
        ? await unwrap(api.PUT("/forms/{formId}/views/{viewId}", { params: { path: { formId, viewId: id } }, body }))
        : await unwrap(api.POST("/forms/{formId}/views", { ...byForm(formId), body }))
      ).view,
    onSuccess: (view, { id }) => qc.setQueryData<SavedView[]>(queryKeys.views(formId), (list = []) => (id ? list.map((v) => (v.id === id ? view : v)) : [...list, view])),
  })
}

export function useDeleteView(formId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (viewId: string) => unwrap(api.DELETE("/forms/{formId}/views/{viewId}", { params: { path: { formId, viewId } } })),
    onSuccess: (_d, viewId) => qc.setQueryData<SavedView[]>(queryKeys.views(formId), (list) => list?.filter((v) => v.id !== viewId)),
  })
}
