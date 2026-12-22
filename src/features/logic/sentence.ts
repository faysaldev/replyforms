import type { FormDefinition, LogicCondition, LogicRule } from "@/features/forms/types"
import { VALUELESS_OPS, opLabel } from "./engine"

const quote = (text: string) => `“${text.length > 60 ? `${text.slice(0, 59)}…` : text}”`

function questionName(def: FormDefinition, id: string | undefined): string {
  const field = id ? def.fields[id] : undefined
  if (!field) return "(choose a question)"
  return quote(field.label.trim() || field.description?.trim() || "Untitled question")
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
  if (!field) return "(choose a question)"
  const text = `${questionName(def, c.fieldId)} ${opLabel(c.op, field.type)}`
  if (VALUELESS_OPS.has(c.op)) return text
  if (c.value === undefined || c.value === "") return `${text} (choose a value)`
  const option = field.options?.find((o) => o.id === c.value)
  if (field.options) return `${text} ${option ? quote(option.label || "Empty option") : "(removed option)"}`
  return `${text} ${typeof c.value === "number" ? c.value : quote(String(c.value))}`
}

const VERB = { show: "Show", hide: "Hide", require: "Require", jump: "Go to" } as const

/** One rule as a sentence: Show “Company” when “Role” is “Manager” and “Team size” is at least 5. */
export function ruleSentence(def: FormDefinition, rule: LogicRule): string {
  const when = rule.conditions.map((c) => conditionText(def, c)).join(rule.match === "any" ? " or " : " and ")
  if (rule.action === "jump") return `After ${pageName(def, rule.fromPageId)}, go to ${pageName(def, rule.targetPageId)} when ${when}.`
  return `${VERB[rule.action]} ${questionName(def, rule.targetFieldId)} when ${when}.`
}

/** Every field a rule reads or changes. */
export const ruleFieldIds = (rule: LogicRule): string[] => [...new Set([...rule.conditions.map((c) => c.fieldId), ...(rule.targetFieldId ? [rule.targetFieldId] : [])])]
