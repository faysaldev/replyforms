import type { LogicRule } from "@/features/forms/types"
import { OPS_BY_TYPE, VALUELESS_OPS, opLabel, type LogicDefinition } from "./engine"

/**
 * What's wrong with each rule, by rule id. Mirrors `logicIssues` in replyforms-server
 * src/modules/forms/forms.logic.ts, so problems show while editing instead of on publish.
 */
const LAYOUT = new Set(["heading", "text_block", "divider"])
const OPTION_OPS = new Set(["equals", "not_equals", "contains", "not_contains"])

type Def = LogicDefinition & { fields: Record<string, { id: string; type: string; options?: { id: string }[] }> }

export function logicIssues(def: Def): Record<string, string[]> {
  const issues: Record<string, string[]> = {}
  const add = (rule: LogicRule, message: string) => {
    const list = (issues[rule.id] ??= [])
    if (!list.includes(message)) list.push(message)
  }
  const order = def.pages.flatMap((p) => p.fieldIds)
  const pageOf = new Map(def.pages.flatMap((p, i) => p.fieldIds.map((id) => [id, i] as const)))

  for (const rule of def.logic ?? []) {
    for (const c of rule.conditions) {
      const field = def.fields[c.fieldId]
      if (!field || LAYOUT.has(field.type)) {
        add(rule, "A condition uses a question that no longer exists")
        continue
      }
      if (!(OPS_BY_TYPE[field.type] ?? []).includes(c.op)) add(rule, `“${opLabel(c.op, field.type)}” can't be used with this question type`)
      const missing = !VALUELESS_OPS.has(c.op) && (c.value === undefined || c.value === "")
      if (missing) add(rule, "A condition is missing its value")
      else if (field.options && OPTION_OPS.has(c.op) && !field.options.some((o) => o.id === c.value)) add(rule, "A condition uses an option that no longer exists")
    }

    if (rule.action === "jump") {
      const from = def.pages.findIndex((p) => p.id === rule.fromPageId)
      if (from === -1) {
        add(rule, "Choose the page this jump starts from")
        continue
      }
      const to = rule.targetPageId === "end" ? Infinity : def.pages.findIndex((p) => p.id === rule.targetPageId)
      if (to === -1) add(rule, "The jump target page no longer exists")
      else if (to <= from) add(rule, "Jumps can only go forward")
      if (rule.conditions.some((c) => (pageOf.get(c.fieldId) ?? Infinity) > from)) add(rule, "A jump can only check questions on its page or earlier")
      continue
    }
    const target = rule.targetFieldId ? def.fields[rule.targetFieldId] : undefined
    if (!target) {
      add(rule, "Choose the question this rule affects")
      continue
    }
    if (rule.action === "require" && LAYOUT.has(target.type)) add(rule, "Only questions can be made required")
    const targetIndex = order.indexOf(target.id)
    if (rule.conditions.some((c) => order.indexOf(c.fieldId) >= targetIndex)) add(rule, "Conditions can only check questions that come before the one they affect")
  }
  return issues
}
