import type { Calculation, FormEnding, FormVariable, LogicCondition, LogicOp, LogicRule } from "@/features/forms/types"

/**
 * Conditional logic, calculations and endings, client copy. Keep in sync with replyforms-server
 * src/modules/forms/forms.logic.ts (same semantics, same tests): the server is the
 * authority on submit, this copy drives what respondents see while filling in.
 */

export const VALUELESS_OPS: ReadonlySet<LogicOp> = new Set(["is_empty", "is_not_empty"])

/** Quiz results: only known once the form is finished, so only endings can check them. */
export const SCORE_IDS = { score: "quiz_score", percent: "quiz_percent" } as const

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
  nps: ["equals", "not_equals", "gt", "gte", "lt", "lte", "is_empty", "is_not_empty"],
  picture_choice: ["contains", "not_contains", "is_empty", "is_not_empty"],
  product_list: ["contains", "not_contains", "is_empty", "is_not_empty"],
  ranking: ["is_not_empty", "is_empty"],
  matrix: ["is_not_empty", "is_empty"],
  address: ["is_not_empty", "is_empty"],
  signature: ["is_not_empty", "is_empty"],
  appointment: ["is_not_empty", "is_empty"],
  /** Calculation variables and the quiz score. */
  variable: ["equals", "not_equals", "gt", "gte", "lt", "lte"],
}

const LISTS = new Set(["multi_choice", "multi_select", "picture_choice", "product_list"])

/** Human labels for operators, adapted to the question type. */
export function opLabel(op: LogicOp, type: string): string {
  if (type === "consent") return op === "is_not_empty" ? "is checked" : "is not checked"
  if (type === "signature") return op === "is_not_empty" ? "is signed" : "is not signed"
  if (type === "appointment") return op === "is_not_empty" ? "is booked" : "is not booked"
  if (type === "file_upload") return op === "is_not_empty" ? "has a file" : "has no file"
  const choice = type === "single_choice" || type === "dropdown"
  const dated = type === "date" || type === "time"
  return {
    equals: choice ? "is" : "is equal to",
    not_equals: choice ? "is not" : "is not equal to",
    contains: LISTS.has(type) ? "includes" : "contains",
    not_contains: LISTS.has(type) ? "does not include" : "does not contain",
    gt: dated ? "is after" : "is greater than",
    gte: "is at least",
    lt: dated ? "is before" : "is less than",
    lte: "is at most",
    is_empty: "is empty",
    is_not_empty: "is answered",
  }[op]
}

/** Minimal shape the engine needs (works for the server and client definition types). */
export interface LogicDefinition {
  pages: { id: string; fieldIds: string[] }[]
  fields: Record<string, { id: string; type: string; required?: boolean; options?: { id: string; value?: number }[] }>
  logic?: LogicRule[]
  variables?: FormVariable[]
  calculations?: Calculation[]
  endings?: FormEnding[]
}

export type Answers = Record<string, unknown>

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

/** Object answers (matrix, address, products) are empty when every part is; 0 is an answer, but not a quantity. */
export const isEmptyAnswer = (v: unknown): boolean =>
  v === undefined ||
  v === null ||
  v === "" ||
  v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (isRecord(v) && Object.values(v).every((part) => part === 0 || isEmptyAnswer(part)))

/** The number behind an answer: what "add the answer of…" adds. Null = not answered or not a number. */
export function numericAnswer(field: LogicDefinition["fields"][string] | undefined, value: unknown): number | null {
  if (!field || isEmptyAnswer(value)) return null
  const worth = (id: unknown) => field.options?.find((o) => o.id === id)?.value ?? 0
  if (Array.isArray(value)) return field.options && field.type !== "ranking" ? value.reduce<number>((sum, id) => sum + worth(id), 0) : null
  if (isRecord(value)) {
    if (field.type === "product_list") return Object.entries(value).reduce((sum, [id, quantity]) => sum + worth(id) * (Number(quantity) || 0), 0)
    if (field.type === "matrix")
      return Object.values(value)
        .flat()
        .reduce<number>((sum, id) => sum + worth(id), 0)
    return null
  }
  if (field.options) return worth(value)
  const n = asNumber(value)
  return Number.isFinite(n) ? n : null
}

/** Binary floats: 0.1 + 0.2 must show and compare as 0.3. */
const tidy = (n: number) => Math.round(n * 1e6) / 1e6
const MAX_TOTAL = 1e12

/** Every variable's value for the answers given so far. */
export function computeVariables(def: LogicDefinition, answers: Answers): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const v of def.variables ?? []) totals[v.id] = v.initial ?? 0
  for (const c of def.calculations ?? []) {
    const current = totals[c.variableId]
    if (current === undefined) continue
    if (c.conditions?.length && !conditionsMet(c, { ...answers, ...totals })) continue
    const by = c.fromFieldId ? (totals[c.fromFieldId] ?? numericAnswer(def.fields[c.fromFieldId], answers[c.fromFieldId])) : (c.value ?? null)
    if (by === null || (c.op === "divide" && by === 0)) continue
    const next = c.op === "add" ? current + by : c.op === "subtract" ? current - by : c.op === "multiply" ? current * by : c.op === "divide" ? current / by : by
    totals[c.variableId] = tidy(Math.max(-MAX_TOTAL, Math.min(MAX_TOTAL, next)))
  }
  return totals
}

const asNumber = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN)
const norm = (v: unknown) => String(v).trim().toLowerCase()

/** Numbers compare numerically; dates/times ("YYYY-MM-DD", "HH:MM") compare as strings. */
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
  if (isRecord(value)) return Number(value[String(target)]) > 0 // product quantities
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

export const conditionsMet = (rule: Pick<LogicRule, "match" | "conditions">, scope: Answers) =>
  rule.match === "any" ? rule.conditions.some((c) => conditionMet(c, scope)) : rule.conditions.every((c) => conditionMet(c, scope))
export const ruleMet: (rule: LogicRule, scope: Answers) => boolean = conditionsMet

/** The ending for a finished form; undefined = the default thank-you screen. An ending without conditions matches everyone. */
export const resolveEnding = (def: LogicDefinition, scope: Answers): FormEnding | undefined =>
  (def.endings ?? []).find((e) => (e.conditions ?? []).length === 0 || conditionsMet(e, scope))

export interface LogicState {
  /** Page ids the respondent goes through, in order. */
  path: string[]
  /** Questions that are asked (on the path and not hidden). */
  visible: Set<string>
  /** Visible questions that must be answered. */
  required: Set<string>
  /** Answers with everything "not asked" removed (what conditions saw). */
  effective: Answers
  /** Calculation results. */
  variables: Record<string, number>
  /** effective + variables: what conditions look at. */
  scope: Answers
}

/**
 * One forward pass: walk the page path; on each page decide every question's visibility
 * from the answers kept so far, then decide the next page from those answers.
 */
export function computeLogic(def: LogicDefinition, answers: Answers): LogicState {
  const rules = def.logic ?? []
  const byTarget = new Map<string, LogicRule[]>()
  for (const r of rules) if (r.targetFieldId) byTarget.set(r.targetFieldId, [...(byTarget.get(r.targetFieldId) ?? []), r])

  const effective: Answers = {}
  const calculates = Boolean(def.variables?.length)
  let scope: Answers = effective
  /** Totals only change when an answer is added. */
  const refresh = () => {
    if (calculates) scope = { ...effective, ...computeVariables(def, effective) }
  }
  refresh()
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
      const shown = shows.length === 0 || shows.some((r) => ruleMet(r, scope))
      const hidden = own.some((r) => r.action === "hide" && ruleMet(r, scope))
      if (!shown || hidden) continue
      visible.add(id)
      if (answers[id] !== undefined) {
        effective[id] = answers[id]
        refresh()
      }
      if (field.required || own.some((r) => r.action === "require" && ruleMet(r, scope))) required.add(id)
    }
    const next = nextPageIndex(def, scope, index)
    if (next === "end") break
    index = next
  }
  return { path, visible, required, effective, variables: computeVariables(def, effective), scope }
}

/** Where "Next" goes from page `current`: the first matching jump, else the following page. */
export function nextPageIndex(def: LogicDefinition, scope: Answers, current: number): number | "end" {
  const pageId = def.pages[current]?.id
  for (const r of def.logic ?? []) {
    if (r.action !== "jump" || r.fromPageId !== pageId || !ruleMet(r, scope)) continue
    if (r.targetPageId === "end") return "end"
    const target = def.pages.findIndex((p) => p.id === r.targetPageId)
    if (target > current) return target // forward only: no loops
  }
  return current + 1 < def.pages.length ? current + 1 : "end"
}

const NUMERIC = new Set(["number", "currency", "rating", "scale", "nps", "hidden"])
const VALUED_OPTIONS = new Set(["single_choice", "dropdown", "multi_choice", "multi_select", "picture_choice", "matrix", "product_list"])
/** Can "add the answer of…" use this question? */
export const isNumericSource = (field: { type: string }) => NUMERIC.has(field.type) || VALUED_OPTIONS.has(field.type)
