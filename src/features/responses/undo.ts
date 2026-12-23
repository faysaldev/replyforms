"use client"

import { useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { toast } from "sonner"
import { create } from "zustand"
import { api, unwrap } from "@/lib/api/client"
import { errorMessage } from "@/lib/api/errors"
import { queryKeys } from "@/lib/query-keys"
import { invalidateResponses } from "./api"
import { moveCounts, type ResponseCounts } from "./counts"
import type { StatusFilter, Submission } from "./types"

type Row = Pick<Submission, "id" | "status">
type ListPage = { submissions: Submission[]; total: number }

const UNDO_MS = 7000

/** Responses that look deleted while "Undo" is still on screen. */
const useHiddenIds = create<{ ids: ReadonlySet<string> }>(() => ({ ids: new Set<string>() }))
const setHidden = (ids: string[], hidden: boolean) =>
  useHiddenIds.setState((s) => {
    const next = new Set(s.ids)
    for (const id of ids) {
      if (hidden) next.add(id)
      else next.delete(id)
    }
    return { ids: next }
  })
export const useHiddenResponses = () => useHiddenIds((s) => s.ids)

const label = (n: number) => `${n} response${n === 1 ? "" : "s"}`

function patchCounts(qc: QueryClient, formId: string, from: Submission["status"][], to: Submission["status"] | null) {
  qc.setQueryData<ResponseCounts>(queryKeys.submissionCounts(formId), (c) => c && moveCounts(c, from, to))
}

const bulk = (formId: string, ids: string[], action: "delete" | "spam" | "not_spam", keepalive = false) =>
  unwrap(api.POST("/forms/{formId}/submissions/bulk", { params: { path: { formId } }, body: { ids, action }, keepalive }))

/**
 * Deleting is permanent on the server, so the request is only sent once the Undo message
 * goes away (or the page is closed). Until then the rows are just hidden.
 */
function deleteWithUndo(qc: QueryClient, formId: string, rows: Row[]) {
  const ids = rows.map((r) => r.id)
  setHidden(ids, true)
  void qc.cancelQueries({ queryKey: queryKeys.submissionCounts(formId) })
  patchCounts(
    qc,
    formId,
    rows.map((r) => r.status),
    null,
  )

  let settled = false
  const settle = () => {
    if (settled) return false
    settled = true
    window.removeEventListener("pagehide", onPageHide)
    return true
  }
  const commit = async (keepalive = false) => {
    if (!settle()) return
    try {
      await bulk(formId, ids, "delete", keepalive)
    } catch (e) {
      toast.error(`Couldn't delete ${label(ids.length)}: ${errorMessage(e)}`)
    } finally {
      // Refresh first, then unhide: otherwise deleted rows flash back.
      await invalidateResponses(qc, formId)
      setHidden(ids, false)
    }
  }
  const onPageHide = () => void commit(true)
  window.addEventListener("pagehide", onPageHide)

  toast(`${label(ids.length)} deleted`, {
    duration: UNDO_MS,
    action: {
      label: "Undo",
      onClick: () => {
        if (!settle()) return
        setHidden(ids, false)
        void invalidateResponses(qc, formId)
      },
    },
    onAutoClose: () => void commit(),
    onDismiss: () => void commit(),
  })
}

const SHOWS: Record<StatusFilter, Submission["status"][]> = { complete: ["COMPLETE"], partial: ["PARTIAL"], spam: ["SPAM"], test: ["TEST"], all: ["COMPLETE", "SPAM"] }

/** Moves rows between Responses and Spam in every cached list, before the server answers. */
function patchLists(qc: QueryClient, formId: string, ids: ReadonlySet<string>, to: "COMPLETE" | "SPAM") {
  for (const [key, data] of qc.getQueriesData<InfiniteData<ListPage>>({ queryKey: [...queryKeys.submissions(formId), "list"] })) {
    if (!data) continue
    const filter = (key.at(-1) as { status: StatusFilter }).status
    const removed = SHOWS[filter].includes(to) ? 0 : data.pages.flatMap((p) => p.submissions).filter((s) => ids.has(s.id)).length
    qc.setQueryData<InfiniteData<ListPage>>(key, {
      ...data,
      pages: data.pages.map((p) => ({
        ...p,
        total: p.total - removed,
        submissions: p.submissions.map((s) => (ids.has(s.id) ? { ...s, status: to } : s)).filter((s) => !ids.has(s.id) || SHOWS[filter].includes(to)),
      })),
    })
  }
}

async function setSpam(qc: QueryClient, formId: string, rows: Row[], spam: boolean, undoable = true) {
  const to = spam ? "SPAM" : "COMPLETE"
  const changing = rows.filter((r) => r.status !== "PARTIAL" && r.status !== "TEST" && r.status !== to)
  if (changing.length === 0) return
  const ids = changing.map((r) => r.id)
  await qc.cancelQueries({ queryKey: queryKeys.submissions(formId) })
  patchLists(qc, formId, new Set(ids), to)
  patchCounts(
    qc,
    formId,
    changing.map((r) => r.status),
    to,
  )
  try {
    await bulk(formId, ids, spam ? "spam" : "not_spam")
    const done = spam ? `${label(ids.length)} marked as spam` : `${label(ids.length)} moved back to Responses`
    if (undoable) {
      toast.success(done, {
        duration: UNDO_MS,
        action: {
          label: "Undo",
          onClick: () =>
            void setSpam(
              qc,
              formId,
              ids.map((id) => ({ id, status: to })),
              !spam,
              false,
            ),
        },
      })
    }
  } catch (e) {
    toast.error(errorMessage(e))
  } finally {
    await invalidateResponses(qc, formId)
  }
}

/** Instant delete / spam for one form's responses, each with an Undo. */
export function useResponseActions(formId: string) {
  const qc = useQueryClient()
  return useMemo(
    () => ({
      remove: (rows: Row[]) => deleteWithUndo(qc, formId, rows),
      markSpam: (rows: Row[]) => void setSpam(qc, formId, rows, true),
      restore: (rows: Row[]) => void setSpam(qc, formId, rows, false),
    }),
    [qc, formId],
  )
}
