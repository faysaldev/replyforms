import type { LogicCondition, LogicOp, LogicRule } from "@/features/forms/types"

/**
 * Conditional logic, client copy. Keep in sync with replyforms-server
 * src/modules/forms/forms.logic.ts (same semantics, same tests): the server is the
 * authority on submit, this copy drives what respondents see while filling in.
 */

export const VALUELESS_OPS: ReadonlySet<LogicOp> = new Set(["is_empty", "is_not_empty"])

export const OPS_BY_TYPE: Record<string, readonly LogicOp[]> = {
  short_text: ["equals", "not_equals", "contains", "not_contains", "is_empty", "is_not_empty"],
  long_text: ["contains", "not_contains", "is_empty", "is_not_empty"],
  email: ["equals", "not_equals", "contains", "not_contains", "is_empty", "is_not_empty"],
  url: ["equals", "not_equals", "contains", "not_contains", "is_empty", "is_not_empty"],
  phone: ["equals", "not_equals", "contains", "not_contains", "is_empty", "is_not_empty"],
  hidden: ["equals", "not_equals", "contains", "not_contains", "is_empty", "is_not_empty"],
  number: ["equals", "not_equals", "gt", "gte", "lt", "lte", "is_empty", "is_not_empty"],
  currency: ["equals", "not_equals", "gt", "gte", "lt", "lte", "is_empty", "is_not_empty"],
  rating: ["equals", "not_equals", "gt", "gte", "lt", "lte", "is_empty", "is_not_empty"],
  scale: ["equals", "not_equals", "gt", "gte", "lt", "lte", "is_empty", "is_not_empty"],
  date: ["equals", "not_equals", "gt", "lt", "is_empty", "is_not_empty"],
  time: ["equals", "not_equals", "gt", "lt", "is_empty", "is_not_empty"],
  single_choice: ["equals", "not_equals", "is_empty", "is_not_empty"],
  dropdown: ["equals", "not_equals", "is_empty", "is_not_empty"],
  multi_choice: ["contains", "not_contains", "is_empty", "is_not_empty"],
  multi_select: ["contains", "not_contains", "is_empty", "is_not_empty"],
  consent: ["is_not_empty", "is_empty"],
  file_upload: ["is_not_empty", "is_empty"],
}

/** Human labels for operators, adapted to the question type. */
export function opLabel(op: LogicOp, type: string): string {
  if (type === "consent") return op === "is_not_empty" ? "is checked" : "is not checked"
  if (type === "file_upload") return op === "is_not_empty" ? "has a file" : "has no file"
  const choice = type === "single_choice" || type === "dropdown"
  const dated = type === "date" || type === "time"
  return {
    equals: choice ? "is" : "is equal to",
    not_equals: choice ? "is not" : "is not equal to",
    contains: type.startsWith("multi") ? "includes" : "contains",
    not_contains: type.startsWith("multi") ? "does not include" : "does not contain",
    gt: dated ? "is after" : "is greater than",
    gte: "is at least",
    lt: dated ? "is before" : "is less than",
    lte: "is at most",
    is_empty: "is empty",
    is_not_empty: "is answered",
  }[op]
}

export interface LogicDefinition {
  pages: { id: string; fieldIds: string[] }[]
  fields: Record<string, { id: string; type: string; required?: boolean }>
  logic?: LogicRule[]
}
export type Answers = Record<string, unknown>

export const isEmptyAnswer = (v: unknown) => v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && v.length === 0)

const asNumber = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN)
const norm = (v: unknown) => String(v).trim().toLowerCase()

function compare(a: unknown, b: unknown): number | null {
  const x = asNumber(a)
  const y = asNumber(b)
  if (Number.isFinite(x) && Number.isFinite(y)) return x - y
  if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0
  return null
}

function equals(value: unknown, target: unknown): boolean {
  if (isEmptyAnswer(value)) return false
  if (Array.isArray(value)) return value.length === 1 && value[0] === target
  if (typeof value === "boolean") return value === (target === true || target === "true")
  const d = compare(value, target)
  if (typeof value === "number" || (typeof target === "number" && d !== null)) return d === 0
  return norm(value) === norm(target)
}

function contains(value: unknown, target: unknown): boolean {
  if (Array.isArray(value)) return value.includes(target)
  if (typeof value === "string") return target !== undefined && norm(value).includes(norm(target))
  return false
}

export function conditionMet(c: LogicCondition, answers: Answers): boolean {
  const v = answers[c.fieldId]
  switch (c.op) {
    case "is_empty":
      return isEmptyAnswer(v)
    case "is_not_empty":
      return !isEmptyAnswer(v)
    case "equals":
      return equals(v, c.value)
    case "not_equals":
      return !equals(v, c.value)
    case "contains":
      return contains(v, c.value)
    case "not_contains":
      return !contains(v, c.value)
    default: {
      if (isEmptyAnswer(v)) return false
      const d = compare(v, c.value)
      if (d === null) return false
      return c.op === "gt" ? d > 0 : c.op === "gte" ? d >= 0 : c.op === "lt" ? d < 0 : d <= 0
    }
  }
}

export const ruleMet = (rule: LogicRule, answers: Answers) =>
  rule.match === "any" ? rule.conditions.some((c) => conditionMet(c, answers)) : rule.conditions.every((c) => conditionMet(c, answers))

export interface LogicState {
  path: string[]
  visible: Set<string>
  required: Set<string>
  effective: Answers
}

export function computeLogic(def: LogicDefinition, answers: Answers): LogicState {
  const rules = def.logic ?? []
  const byTarget = new Map<string, LogicRule[]>()
  for (const r of rules) if (r.targetFieldId) byTarget.set(r.targetFieldId, [...(byTarget.get(r.targetFieldId) ?? []), r])

  const effective: Answers = {}
  const visible = new Set<string>()
  const required = new Set<string>()
  const path: string[] = []
  let index = 0

  for (let guard = 0; index < def.pages.length && guard <= def.pages.length; guard++) {
    const page = def.pages[index]!
    path.push(page.id)
    for (const id of page.fieldIds) {
      const field = def.fields[id]
      if (!field) continue
      const own = byTarget.get(id) ?? []
      const shows = own.filter((r) => r.action === "show")
      const shown = shows.length === 0 || shows.some((r) => ruleMet(r, effective))
      const hidden = own.some((r) => r.action === "hide" && ruleMet(r, effective))
      if (!shown || hidden) continue
      visible.add(id)
      if (answers[id] !== undefined) effective[id] = answers[id]
      if (field.required || own.some((r) => r.action === "require" && ruleMet(r, effective))) required.add(id)
    }
    const next = nextPageIndex(def, effective, index)
    if (next === "end") break
    index = next
  }
  return { path, visible, required, effective }
}

export function nextPageIndex(def: LogicDefinition, effective: Answers, current: number): number | "end" {
  const pageId = def.pages[current]?.id
  for (const r of def.logic ?? []) {
    if (r.action !== "jump" || r.fromPageId !== pageId || !ruleMet(r, effective)) continue
    if (r.targetPageId === "end") return "end"
    const target = def.pages.findIndex((p) => p.id === r.targetPageId)
    if (target > current) return target
  }
  return current + 1 < def.pages.length ? current + 1 : "end"
}
