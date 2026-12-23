"use client"

import { createContext, useContext } from "react"
import { createStore, useStore, type StoreApi } from "zustand"
import type { FormDefinition } from "@/features/forms/types"
import { locate } from "./lib/definition"
import { stillWrong, type Issues } from "./lib/issues"

const HISTORY_LIMIT = 100
/** Consecutive edits to the same input within this window become one undo step. */
const COALESCE_MS = 1000

export type SaveStatus = "saved" | "dirty" | "saving" | "error" | "conflict"

export interface BuilderState {
  def: FormDefinition
  selectedId: string | null
  /** The page being worked on when no field is selected. Read it through `currentPageId()`. */
  activePageId: string | null
  /** Field or page that was just added: pulses once on the canvas. */
  addedId: string | null
  /** Fields to outline on the canvas (hovering a logic rule). */
  highlighted: readonly string[]
  past: FormDefinition[]
  future: FormDefinition[]
  /** Increments on every content change; the autosaver compares it with savedChangeId. */
  changeId: number
  /** Publish problems (see lib/issues), cleared as they are solved. */
  issues: Issues
  save: { status: SaveStatus; revision: number; savedChangeId: number; savedAt: string | null; error: string | null }

  apply: (edit: (def: FormDefinition) => FormDefinition, opts?: { select?: string | null; page?: string; added?: string; coalesceKey?: string; touches?: string }) => void
  select: (id: string | null) => void
  /** Work on a page: clears the field selection so new fields go to the end of it. */
  focusPage: (pageId: string) => void
  clearAdded: () => void
  highlight: (fieldIds: readonly string[]) => void
  undo: () => void
  redo: () => void
  setIssues: (issues: Issues) => void
  clearIssue: (key: string) => void
  /** Replace everything with a server copy (initial load, restore, reload after conflict). */
  reset: (def: FormDefinition, revision: number, savedAt: string) => void
  patchSave: (patch: Partial<BuilderState["save"]>) => void
}

const pageOfField = (def: FormDefinition, fieldId: string | null) => {
  const where = fieldId ? locate(def, fieldId) : null
  return where ? def.pages[where.pageIndex]!.id : null
}

/** Where new fields go: the selected field's page, else the page last worked on, else the last page. */
export function currentPageId(s: Pick<BuilderState, "def" | "selectedId" | "activePageId">): string {
  const active = s.def.pages.some((p) => p.id === s.activePageId) ? s.activePageId : null
  return pageOfField(s.def, s.selectedId) ?? active ?? s.def.pages.at(-1)!.id
}

export const isDirty = (s: BuilderState) => s.changeId !== s.save.savedChangeId

export function createBuilderStore(def: FormDefinition, revision: number, savedAt: string): StoreApi<BuilderState> {
  let lastCoalesce: { key: string; at: number } | null = null

  return createStore<BuilderState>((set, get) => ({
    def,
    selectedId: null,
    activePageId: null,
    addedId: null,
    highlighted: [],
    past: [],
    future: [],
    changeId: 0,
    issues: {},
    save: { status: "saved", revision, savedChangeId: 0, savedAt, error: null },

    apply: (edit, opts = {}) => {
      const state = get()
      const next = edit(state.def)
      if (next === state.def) {
        if (opts.select !== undefined) set({ selectedId: opts.select })
        return
      }
      const now = Date.now()
      const coalesce = opts.coalesceKey !== undefined && lastCoalesce?.key === opts.coalesceKey && now - lastCoalesce.at < COALESCE_MS
      lastCoalesce = opts.coalesceKey ? { key: opts.coalesceKey, at: now } : null

      const issues = stillWrong(opts.touches && state.issues[opts.touches] ? omit(state.issues, opts.touches) : state.issues, next)
      const selectedId = opts.select !== undefined ? opts.select : state.selectedId
      set({
        def: next,
        past: coalesce ? state.past : [...state.past, state.def].slice(-HISTORY_LIMIT),
        future: [],
        changeId: state.changeId + 1,
        issues,
        selectedId,
        activePageId: opts.page ?? pageOfField(next, selectedId) ?? state.activePageId,
        addedId: opts.added ?? state.addedId,
        save: state.save.status === "saved" ? { ...state.save, status: "dirty" } : state.save,
      })
    },

    select: (id) => set((s) => ({ selectedId: id, activePageId: pageOfField(s.def, id ?? s.selectedId) ?? s.activePageId })),
    focusPage: (pageId) => set({ selectedId: null, activePageId: pageId }),
    clearAdded: () => set({ addedId: null }),
    highlight: (highlighted) => set({ highlighted }),

    undo: () => {
      const { past, def, future, changeId, save, selectedId } = get()
      const previous = past.at(-1)
      if (!previous) return
      lastCoalesce = null
      set({
        def: previous,
        issues: stillWrong(get().issues, previous),
        past: past.slice(0, -1),
        future: [def, ...future],
        changeId: changeId + 1,
        selectedId: selectedId && previous.fields[selectedId] ? selectedId : null,
        save: save.status === "saved" ? { ...save, status: "dirty" } : save,
      })
    },

    redo: () => {
      const { past, def, future, changeId, save, selectedId } = get()
      const next = future[0]
      if (!next) return
      lastCoalesce = null
      set({
        def: next,
        issues: stillWrong(get().issues, next),
        past: [...past, def],
        future: future.slice(1),
        changeId: changeId + 1,
        selectedId: selectedId && next.fields[selectedId] ? selectedId : null,
        save: save.status === "saved" ? { ...save, status: "dirty" } : save,
      })
    },

    setIssues: (issues) => set({ issues }),
    clearIssue: (key) => set((s) => (s.issues[key] ? { issues: omit(s.issues, key) } : s)),

    reset: (nextDef, nextRevision, savedAt) => {
      lastCoalesce = null
      const changeId = get().changeId + 1
      set({
        def: nextDef,
        past: [],
        future: [],
        changeId,
        issues: {},
        selectedId: null,
        activePageId: null,
        addedId: null,
        highlighted: [],
        save: { status: "saved", revision: nextRevision, savedChangeId: changeId, savedAt, error: null },
      })
    },

    patchSave: (patch) => set((s) => ({ save: { ...s.save, ...patch } })),
  }))
}

function omit<T extends Record<string, unknown>>(obj: T, key: string): T {
  const rest = { ...obj }
  delete rest[key]
  return rest
}

export const BuilderStoreContext = createContext<StoreApi<BuilderState> | null>(null)

export function useBuilderStoreApi(): StoreApi<BuilderState> {
  const store = useContext(BuilderStoreContext)
  if (!store) throw new Error("Builder components must be inside <BuilderStoreContext>")
  return store
}

/** Subscribe to a slice of builder state (re-renders only when that slice changes). */
export function useBuilder<T>(selector: (state: BuilderState) => T): T {
  return useStore(useBuilderStoreApi(), selector)
}
