import type { FormDefinition, FormField, LogicCondition } from "@/features/forms/types"
import { newId } from "./ids"

/**
 * Pure, immutable operations on a form definition. Every builder edit goes through one
 * of these, so the structural rules the server enforces (every field on exactly one page,
 * at least one page) always hold.
 */

export const emptyDefinition = (pageId = newId()): FormDefinition => ({
  pages: [{ id: pageId, fieldIds: [] }],
  fields: {},
  logic: [],
  variables: [],
  calculations: [],
  endings: [],
  quiz: { enabled: false, showScore: true, showAnswers: true },
  languages: { default: "en", others: [] },
  translations: {},
})

export interface Position {
  pageId: string
  index?: number
}

export function locate(def: FormDefinition, fieldId: string): { pageIndex: number; index: number } | null {
  for (let p = 0; p < def.pages.length; p++) {
    const index = def.pages[p]!.fieldIds.indexOf(fieldId)
    if (index !== -1) return { pageIndex: p, index }
  }
  return null
}

const insertAt = <T>(list: T[], item: T, index = list.length) => {
  const copy = list.slice()
  copy.splice(Math.max(0, Math.min(index, copy.length)), 0, item)
  return copy
}

export function addField(def: FormDefinition, field: FormField, at: Position): FormDefinition {
  return {
    ...def,
    fields: { ...def.fields, [field.id]: field },
    pages: def.pages.map((p) => (p.id === at.pageId ? { ...p, fieldIds: insertAt(p.fieldIds, field.id, at.index) } : p)),
  }
}

export function updateField(def: FormDefinition, fieldId: string, patch: Partial<Omit<FormField, "id" | "type">>): FormDefinition {
  const field = def.fields[fieldId]
  if (!field) return def
  const next: FormField = { ...field, ...patch }
  // `undefined` means "unset": drop the key so the saved JSON stays minimal.
  for (const key of Object.keys(patch) as (keyof FormField)[]) if (next[key] === undefined) delete next[key]
  // A removed option can't stay the right answer.
  if (patch.options && next.quiz) next.quiz = { ...next.quiz, correct: next.quiz.correct.filter((id) => patch.options!.some((o) => o.id === id)) }
  return { ...def, fields: { ...def.fields, [fieldId]: next } }
}

export function removeField(def: FormDefinition, fieldId: string): FormDefinition {
  if (!def.fields[fieldId]) return def
  const fields = { ...def.fields }
  delete fields[fieldId]
  return {
    ...withoutUses(def, fieldId),
    fields,
    pages: def.pages.map((p) => ({ ...p, fieldIds: p.fieldIds.filter((id) => id !== fieldId) })),
    translations: withoutTexts(def.translations, `f.${fieldId}.`),
  }
}

/**
 * Nothing may point at a deleted question or calculation: its conditions go, and so do the
 * rules and steps left with nothing to check. An ending keeps its last condition (shown as
 * a problem to fix), because without one it would be shown to everybody.
 */
function withoutUses(def: FormDefinition, id: string): FormDefinition {
  const others = (conditions: LogicCondition[]) => (conditions.some((c) => c.fieldId === id) ? conditions.filter((c) => c.fieldId !== id) : conditions)
  const strip = <T extends { conditions: LogicCondition[] }>(item: T): T => {
    const conditions = others(item.conditions)
    return conditions === item.conditions ? item : { ...item, conditions }
  }
  return {
    ...def,
    logic: def.logic
      .filter((r) => r.targetFieldId !== id)
      .map(strip)
      .filter((r) => r.conditions.length > 0),
    calculations: def.calculations.filter((c) => c.fromFieldId !== id && c.variableId !== id && !(c.conditions.length > 0 && others(c.conditions).length === 0)).map(strip),
    endings: def.endings.map((e) => (others(e.conditions).length === 0 ? e : strip(e))),
  }
}

function withoutTexts(translations: FormDefinition["translations"], prefix: string): FormDefinition["translations"] {
  return Object.fromEntries(Object.entries(translations).map(([lang, texts]) => [lang, Object.fromEntries(Object.entries(texts).filter(([key]) => !key.startsWith(prefix)))]))
}

/** Copies a field (fresh field and option ids) directly below the original. */
export function duplicateField(def: FormDefinition, fieldId: string): { def: FormDefinition; newId: string } | null {
  const field = def.fields[fieldId]
  const where = locate(def, fieldId)
  if (!field || !where) return null
  const copy: FormField = { ...structuredClone(field), id: newId() }
  // These must stay unique in the form.
  delete copy.leadMapping
  delete copy.prefillKey
  const fresh = new Map([...(field.options ?? []), ...(field.rows ?? [])].map((o) => [o.id, newId()]))
  const renewed = (id: string) => fresh.get(id) ?? id
  if (field.options) copy.options = field.options.map((o) => ({ ...o, id: renewed(o.id) }))
  if (field.rows) copy.rows = field.rows.map((o) => ({ ...o, id: renewed(o.id) }))
  if (copy.quiz) copy.quiz.correct = copy.quiz.correct.map(renewed)

  const prefix = `f.${fieldId}.`
  const translations = Object.fromEntries(
    Object.entries(def.translations).map(([lang, texts]) => {
      const copied = Object.entries(texts).flatMap(([key, text]) =>
        key.startsWith(prefix) ? [[`f.${copy.id}.${key.slice(prefix.length).split(".").map(renewed).join(".")}`, text]] : [],
      )
      return [lang, { ...texts, ...Object.fromEntries(copied) }]
    }),
  )
  return { def: addField({ ...def, translations }, copy, { pageId: def.pages[where.pageIndex]!.id, index: where.index + 1 }), newId: copy.id }
}

export function moveField(def: FormDefinition, fieldId: string, to: Position): FormDefinition {
  const from = locate(def, fieldId)
  if (!from) return def
  const pages = def.pages.map((p) => ({ ...p, fieldIds: p.fieldIds.filter((id) => id !== fieldId) }))
  const target = pages.findIndex((p) => p.id === to.pageId)
  if (target === -1) return def
  pages[target] = { ...pages[target]!, fieldIds: insertAt(pages[target]!.fieldIds, fieldId, to.index) }
  return { ...def, pages }
}

/** Swaps a field with its neighbour in the same page (keyboard / menu reordering). */
export function nudgeField(def: FormDefinition, fieldId: string, direction: -1 | 1): FormDefinition {
  const where = locate(def, fieldId)
  if (!where) return def
  const page = def.pages[where.pageIndex]!
  const target = where.index + direction
  if (target < 0 || target >= page.fieldIds.length) return def
  return moveField(def, fieldId, { pageId: page.id, index: target })
}

/** Adds a page break: a new page after `afterPageId` (default: last page). */
export function addPage(def: FormDefinition, afterPageId?: string): { def: FormDefinition; pageId: string } {
  const pageId = newId()
  const after = afterPageId ? def.pages.findIndex((p) => p.id === afterPageId) : def.pages.length - 1
  return { def: { ...def, pages: insertAt(def.pages, { id: pageId, fieldIds: [] }, after + 1) }, pageId }
}

/** Removes a page break: its fields join the previous page (or the next one for page 1). */
export function removePage(def: FormDefinition, pageId: string): FormDefinition {
  if (def.pages.length <= 1) return def
  const index = def.pages.findIndex((p) => p.id === pageId)
  if (index === -1) return def
  const removed = def.pages[index]!
  const mergeInto = index === 0 ? 1 : index - 1
  const pages = def.pages.map((p, i) => (i === mergeInto ? { ...p, fieldIds: index === 0 ? [...removed.fieldIds, ...p.fieldIds] : [...p.fieldIds, ...removed.fieldIds] } : p))
  return {
    ...def,
    pages: pages.filter((_, i) => i !== index),
    logic: def.logic.filter((r) => r.fromPageId !== pageId && r.targetPageId !== pageId),
    translations: withoutTexts(def.translations, `p.${pageId}.`),
  }
}

export function renamePage(def: FormDefinition, pageId: string, title: string): FormDefinition {
  // Leaving the box without typing is not an edit: nothing to save, undo or publish.
  if ((def.pages.find((p) => p.id === pageId)?.title ?? "") === title) return def
  return { ...def, pages: def.pages.map((p) => (p.id === pageId ? { ...p, title: title || undefined } : p)) }
}

export const orderedFields = (def: FormDefinition): FormField[] => def.pages.flatMap((p) => p.fieldIds.map((id) => def.fields[id]!).filter(Boolean))

// ── logic rules, calculation steps, endings ─────────────────
type ListKey = "logic" | "calculations" | "endings" | "variables"
type Item<K extends ListKey> = FormDefinition[K][number]

export const addItem = <K extends ListKey>(def: FormDefinition, key: K, item: Item<K>): FormDefinition => ({ ...def, [key]: [...def[key], item] })
export const updateItem = <K extends ListKey>(def: FormDefinition, key: K, item: Item<K>): FormDefinition => ({ ...def, [key]: def[key].map((x) => (x.id === item.id ? item : x)) })
export const removeItem = (def: FormDefinition, key: ListKey, id: string): FormDefinition => ({
  ...def,
  [key]: (def[key] as { id: string }[]).filter((x) => x.id !== id),
  ...(key === "endings" ? { translations: withoutTexts(def.translations, `e.${id}.`) } : {}),
})
/** Order matters for steps (run top to bottom) and endings (first match wins). */
export function moveItem(def: FormDefinition, key: ListKey, id: string, direction: -1 | 1): FormDefinition {
  const list = [...def[key]] as { id: string }[]
  const from = list.findIndex((x) => x.id === id)
  const to = from + direction
  if (from === -1 || to < 0 || to >= list.length) return def
  ;[list[from], list[to]] = [list[to]!, list[from]!]
  return { ...def, [key]: list }
}
/** A calculation goes with its steps and everything that checks it. */
export const removeVariable = (def: FormDefinition, id: string): FormDefinition => removeItem(withoutUses(def, id), "variables", id)
