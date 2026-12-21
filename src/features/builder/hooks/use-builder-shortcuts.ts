"use client"

import { useEffect } from "react"
import { duplicateField, removeField } from "../lib/definition"
import { useBuilderStoreApi } from "../store"

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.getAttribute("role") === "combobox")

/** ⌘/Ctrl+Z undo · ⇧⌘Z / ⌘Y redo · ⌘S save · ⌘D duplicate · Delete remove · Esc deselect. */
export function useBuilderShortcuts({ onSave, enabled }: { onSave: () => void; enabled: boolean }) {
  const store = useBuilderStoreApi()

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      const s = store.getState()
      const key = e.key.toLowerCase()

      if (mod && key === "s") {
        e.preventDefault()
        onSave()
        return
      }
      // Inside inputs the browser's own undo / delete must keep working.
      if (isTyping(e.target)) return

      if (mod && key === "z") {
        e.preventDefault()
        if (e.shiftKey) s.redo()
        else s.undo()
      } else if (mod && key === "y") {
        e.preventDefault()
        s.redo()
      } else if (mod && key === "d" && s.selectedId) {
        e.preventDefault()
        const id = s.selectedId
        let copyId: string | null = null
        s.apply((def) => {
          const result = duplicateField(def, id)
          copyId = result?.newId ?? null
          return result?.def ?? def
        })
        if (copyId) s.select(copyId)
      } else if ((e.key === "Delete" || e.key === "Backspace") && s.selectedId) {
        e.preventDefault()
        const id = s.selectedId
        s.apply((def) => removeField(def, id), { select: null })
      } else if (e.key === "Escape" && s.selectedId) {
        s.select(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [enabled, onSave, store])
}
