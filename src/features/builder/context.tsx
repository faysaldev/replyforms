"use client"

import { createContext, useContext } from "react"
import type { FieldType, Form } from "@/features/forms/types"
import type { Position } from "./lib/definition"

export type DropIndicator = { fieldId: string; after: boolean } | { pageId: string } | null

export interface BuilderContextValue {
  form: Form
  /** Viewers, reviewers and archived forms get a read-only builder. */
  readOnly: boolean
  readOnlyReason: string | null
  /** Resolves when the server has every edit (⌘S, Publish, restore). */
  flush: () => Promise<void>
  insertField: (type: FieldType, at?: Position) => void
  insertPage: () => void
  dropIndicator: DropIndicator
  /** True while dragging something that would be inserted (not reordered in place). */
  insertingDrag: boolean
}

export const BuilderContext = createContext<BuilderContextValue | null>(null)

export function useBuilderContext() {
  const ctx = useContext(BuilderContext)
  if (!ctx) throw new Error("useBuilderContext must be used inside the builder")
  return ctx
}
