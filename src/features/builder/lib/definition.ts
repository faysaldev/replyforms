import type { FormDefinition, FormField, LogicRule } from "@/features/forms/types"
import { newId } from "./ids"

/**
 * Pure, immutable operations on a form definition. Every builder edit goes through one
 * of these, so the structural rules the server enforces (every field on exactly one page,
 * at least one page) always hold.
 */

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

const insertAt = <T,>(list: T[], item: T, index = list.length) => {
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
  return { ...def, fields: { ...def.fields, [fieldId]: next } }
}

export function removeField(def: FormDefinition, fieldId: string): FormDefinition {
  if (!def.fields[fieldId]) return def
  const fields = { ...def.fields }
  delete fields[fieldId]
  return {
    fields,
    pages: def.pages.map((p) => ({ ...p, fieldIds: p.fieldIds.filter((id) => id !== fieldId) })),
    logic: withoutField(def.logic ?? [], fieldId),
  }
}

/** Rules can't point at a deleted question: drop its conditions, and rules left empty or targeting it. */
function withoutField(rules: LogicRule[], fieldId: string): LogicRule[] {
  return rules
    .filter((r) => r.targetFieldId !== fieldId)
    .map((r) => (r.conditions.some((c) => c.fieldId === fieldId) ? { ...r, conditions: r.conditions.filter((c) => c.fieldId !== fieldId) } : r))
    .filter((r) => r.conditions.length > 0)
}

/** Copies a field (fresh field and option ids) directly below the original. */
export function duplicateField(def: FormDefinition, fieldId: string): { def: FormDefinition; newId: string } | null {
  const field = def.fields[fieldId]
  const where = locate(def, fieldId)
  if (!field || !where) return null
  const copy: FormField = {
    ...structuredClone(field),
    id: newId(),
    options: field.options?.map((o) => ({ ...o, id: newId() })),
    leadMapping: undefined, // a lead mapping must stay unique
  }
  if (!copy.options) delete copy.options
  delete copy.leadMapping
  return { def: addField(def, copy, { pageId: def.pages[where.pageIndex]!.id, index: where.index + 1 }), newId: copy.id }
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
  const pages = def.pages.map((p, i) =>
    i === mergeInto ? { ...p, fieldIds: index === 0 ? [...removed.fieldIds, ...p.fieldIds] : [...p.fieldIds, ...removed.fieldIds] } : p,
  )
  return {
    ...def,
    pages: pages.filter((_, i) => i !== index),
    logic: (def.logic ?? []).filter((r) => r.fromPageId !== pageId && r.targetPageId !== pageId),
  }
}

export function renamePage(def: FormDefinition, pageId: string, title: string): FormDefinition {
  return { ...def, pages: def.pages.map((p) => (p.id === pageId ? { ...p, title: title || undefined } : p)) }
}

export const orderedFields = (def: FormDefinition): FormField[] =>
  def.pages.flatMap((p) => p.fieldIds.map((id) => def.fields[id]!).filter(Boolean))

// ── logic rules ─────────────────────────────────────────────
export const addRule = (def: FormDefinition, rule: LogicRule): FormDefinition => ({ ...def, logic: [...(def.logic ?? []), rule] })
export const updateRule = (def: FormDefinition, rule: LogicRule): FormDefinition => ({ ...def, logic: (def.logic ?? []).map((r) => (r.id === rule.id ? rule : r)) })
export const removeRule = (def: FormDefinition, ruleId: string): FormDefinition => ({ ...def, logic: (def.logic ?? []).filter((r) => r.id !== ruleId) })
