import type { Calculation, FormDefinition, LogicCondition, LogicRule } from "@/features/forms/types"
import { SCORE_IDS, VALUELESS_OPS, opLabel } from "./engine"
import { plainLabel } from "./piping"

const quote = (text: string) => `“${text.length > 60 ? `${text.slice(0, 59)}…` : text}”`

/** Calculations and quiz results can be checked like questions. */
export function valueName(def: FormDefinition, id: string | undefined): string | null {
  if (id === SCORE_IDS.score) return "Quiz score"
  if (id === SCORE_IDS.percent) return "Quiz score in %"
  return def.variables.find((v) => v.id === id)?.name ?? null
}

function questionName(def: FormDefinition, id: string | undefined): string {
  const value = valueName(def, id)
  if (value !== null) return quote(value || "Untitled calculation")
  const field = id ? def.fields[id] : undefined
  if (!field) return "(choose a question)"
  return quote(plainLabel(def, field.label.trim() || field.description?.trim() || "") || "Untitled question")
}

function pageName(def: FormDefinition, id: string | undefined): string {
  if (id === "end") return "the end of the form"
  const i = def.pages.findIndex((p) => p.id === id)
  if (i === -1) return "(choose a page)"
  const title = def.pages[i]!.title
  return title ? quote(title) : `page ${i + 1}`
}

function conditionText(def: FormDefinition, c: LogicCondition): string {
  const field = def.fields[c.fieldId]
  if (!field && valueName(def, c.fieldId) === null) return "(choose a question)"
  const text = `${questionName(def, c.fieldId)} ${opLabel(c.op, field?.type ?? "variable")}`
  if (VALUELESS_OPS.has(c.op)) return text
  if (c.value === undefined || c.value === "") return `${text} (choose a value)`
  const option = field?.options?.find((o) => o.id === c.value)
  if (field?.options) return `${text} ${option ? quote(option.label || "Empty option") : "(removed option)"}`
  return `${text} ${typeof c.value === "number" ? c.value : quote(String(c.value))}`
}

/** “Role” is “Manager” and “Team size” is at least 5. */
export const conditionsText = (def: FormDefinition, item: { match: "all" | "any"; conditions: LogicCondition[] }) =>
  item.conditions.map((c) => conditionText(def, c)).join(item.match === "any" ? " or " : " and ")

const VERB = { show: "Show", hide: "Hide", require: "Require", jump: "Go to" } as const

/** One rule as a sentence: Show “Company” when “Role” is “Manager” and “Team size” is at least 5. */
export function ruleSentence(def: FormDefinition, rule: LogicRule): string {
  const when = conditionsText(def, rule)
  if (rule.action === "jump") return `After ${pageName(def, rule.fromPageId)}, go to ${pageName(def, rule.targetPageId)} when ${when}.`
  return `${VERB[rule.action]} ${questionName(def, rule.targetFieldId)} when ${when}.`
}

/** Every field a rule reads or changes. */
export const ruleFieldIds = (rule: LogicRule): string[] => [...new Set([...rule.conditions.map((c) => c.fieldId), ...(rule.targetFieldId ? [rule.targetFieldId] : [])])]

/** One calculation step as a sentence: Add the number from “Seats” to “Price” when … */
export function stepSentence(def: FormDefinition, step: Calculation): string {
  const by = step.fromFieldId ? `the number from ${questionName(def, step.fromFieldId)}` : (step.value ?? "(enter a number)")
  const target = questionName(def, step.variableId)
  const what = {
    add: `Add ${by} to ${target}`,
    subtract: `Subtract ${by} from ${target}`,
    multiply: `Multiply ${target} by ${by}`,
    divide: `Divide ${target} by ${by}`,
    set: `Set ${target} to ${by}`,
  }[step.op]
  return `${what}${step.conditions.length ? ` when ${conditionsText(def, step)}` : ""}.`
}
