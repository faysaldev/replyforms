"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useRef } from "react"
import { saveDraft } from "@/features/forms/api"
import type { Form } from "@/features/forms/types"
import type { User } from "@/features/users/api"
import { apiUrl } from "@/lib/api/client"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { queryKeys } from "@/lib/query-keys"
import { orderedFields } from "../lib/definition"
import { isDirty, useBuilderStoreApi } from "../store"

const DEBOUNCE_MS = 800
const MAX_BACKOFF_MS = 30_000
const QUESTION_TYPES_EXCLUDED = new Set(["heading", "text_block", "divider", "hidden"])

/**
 * Saves the draft ~0.8 s after the last edit. Requests are strictly serialised (one in
 * flight), each carries the revision it was based on, and a 409 stops autosave until the
 * user resolves the conflict. Network errors retry with exponential backoff.
 * Returns `flush()`, which resolves once the server has everything (used by ⌘S and Publish).
 */
export function useAutosave(formId: string, user: User, enabled: boolean) {
  const store = useBuilderStoreApi()
  const qc = useQueryClient()
  const inFlight = useRef<Promise<void> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const backoff = useRef(2000)

  const saveOnce = useCallback(async () => {
    const snapshot = store.getState()
    const { changeId, def } = snapshot
    snapshot.patchSave({ status: "saving", error: null })
    try {
      const saved = await saveDraft(formId, def, snapshot.save.revision)
      backoff.current = 2000
      const now = store.getState()
      now.patchSave({
        revision: saved.revision,
        savedChangeId: changeId,
        savedAt: saved.updatedAt,
        status: now.changeId === changeId ? "saved" : "dirty",
      })
      // Keep the cached form in sync so leaving and coming back shows the saved draft.
      qc.setQueryData<Form>(queryKeys.form(formId), (old) =>
        old && {
          ...old,
          schema: def,
          revision: saved.revision,
          updatedAt: saved.updatedAt,
          updatedBy: { id: user.id, name: user.name },
          hasUnpublishedChanges: old.publishedVersion !== null,
          questionCount: orderedFields(def).filter((f) => !QUESTION_TYPES_EXCLUDED.has(f.type)).length,
        },
      )
    } catch (error) {
      const conflict = error instanceof ApiError && error.status === 409
      store.getState().patchSave({ status: conflict ? "conflict" : "error", error: errorMessage(error) })
      if (!conflict) {
        clearTimeout(timer.current)
        timer.current = setTimeout(() => void flushRef.current(), backoff.current)
        backoff.current = Math.min(backoff.current * 2, MAX_BACKOFF_MS)
      }
    }
  }, [formId, qc, store, user.id, user.name])

  const flush = useCallback(async () => {
    if (!enabled) return
    clearTimeout(timer.current)
    // Loop: edits made while a save was in flight need another save.
    for (;;) {
      if (inFlight.current) {
        await inFlight.current
        continue
      }
      const state = store.getState()
      if (!isDirty(state) || state.save.status === "conflict") return
      inFlight.current = saveOnce().finally(() => (inFlight.current = null))
      await inFlight.current
      if (store.getState().save.status === "error") return
    }
  }, [enabled, saveOnce, store])

  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  // Debounced save on every content change.
  useEffect(() => {
    if (!enabled) return
    return store.subscribe((state, prev) => {
      if (state.changeId === prev.changeId) return
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void flushRef.current(), DEBOUNCE_MS)
    })
  }, [enabled, store])

  // Leaving the page: warn while unsaved, and fire a best-effort save that outlives the tab.
  useEffect(() => {
    if (!enabled) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const s = store.getState()
      if (isDirty(s) || s.save.status === "saving") e.preventDefault()
    }
    const onPageHide = () => {
      const s = store.getState()
      if (!isDirty(s) || s.save.status === "conflict" || inFlight.current) return
      void fetch(apiUrl(`/forms/${formId}/draft`), {
        method: "PATCH",
        keepalive: true,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schema: s.def, baseRevision: s.save.revision }),
      }).catch(() => undefined)
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    window.addEventListener("pagehide", onPageHide)
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload)
      window.removeEventListener("pagehide", onPageHide)
      clearTimeout(timer.current)
      // In-app navigation away from the builder: save what's left.
      void flushRef.current()
    }
  }, [enabled, formId, store])

  return flush
}
