import type { LogicCondition } from "@/features/forms/types"
import { OPS_BY_TYPE, VALUELESS_OPS, isNumericSource, opLabel, type LogicDefinition } from "./engine"

/**
 * Mirrors `logicIssues` in replyforms-server src/modules/forms/forms.logic.ts, so problems
 * show while editing instead of on publish.
 */
const LAYOUT = new Set(["heading", "text_block", "divider"])

type CheckedDefinition = LogicDefinition & { quiz?: { enabled?: boolean } }

/** What's wrong with a list of conditions. `allowScore`: the quiz score is only known at the end. */
export function conditionIssues(def: CheckedDefinition, conditions: LogicCondition[], allowScore = false): string[] {
  const out: string[] = []
  const variables = new Set((def.variables ?? []).map((v) => v.id))
  for (const c of conditions) {
    const isScore = c.fieldId === "quiz_score" || c.fieldId === "quiz_percent"
    const field = variables.has(c.fieldId) || (isScore && allowScore && def.quiz?.enabled) ? { id: c.fieldId, type: "variable", options: undefined } : def.fields[c.fieldId]
    if (!field || LAYOUT.has(field.type)) {
      out.push(isScore ? "Turn on quiz mode to check the score" : "A condition uses a question that no longer exists")
      continue
    }
    if (!(OPS_BY_TYPE[field.type] ?? []).includes(c.op)) out.push(`“${opLabel(c.op, field.type)}” can't be used with this question type`)
    if (!VALUELESS_OPS.has(c.op) && (c.value === undefined || c.value === "")) out.push("A condition is missing its value")
    else if (field.options && ["equals", "not_equals", "contains", "not_contains"].includes(c.op) && !field.options.some((o) => o.id === c.value)) {
      out.push("A condition uses an option that no longer exists")
    }
  }
  return out
}

const HTTP_URL = /^https?:\/\/[^\s/{}]+([/?#]\S*)?$/i
/** Answers may be piped into the path or query, never into the host. */
export const isRedirectUrl = (url: string) => {
  if (!HTTP_URL.test(url.replace(/\{\{[^}]*\}\}/g, (token) => token.replace(/\s/g, "")))) return false
  try {
    return Boolean(new URL(url).host)
  } catch {
    return false
  }
}

/** What's wrong, by rule / calculation / variable / ending id. */
export function logicIssues(def: CheckedDefinition): Record<string, string[]> {
  const issues: Record<string, string[]> = {}
  const add = (rule: { id: string }, message: string) => {
    const list = (issues[rule.id] ??= [])
    if (!list.includes(message)) list.push(message)
  }
  const order = def.pages.flatMap((p) => p.fieldIds)
  const pageOf = new Map(def.pages.flatMap((p, i) => p.fieldIds.map((id) => [id, i] as const)))
  const variables = new Set((def.variables ?? []).map((v) => v.id))
  const ids = new Set<string>()

  for (const rule of def.logic ?? []) {
    if (ids.has(rule.id)) add(rule, "Duplicate rule id")
    ids.add(rule.id)
    for (const message of conditionIssues(def, rule.conditions)) add(rule, message)
    /** Variables have a value everywhere, so only questions have a position. */
    const asked = rule.conditions.filter((c) => !variables.has(c.fieldId))

    if (rule.action === "jump") {
      const from = def.pages.findIndex((p) => p.id === rule.fromPageId)
      if (from === -1) {
        add(rule, "Choose the page this jump starts from")
        continue
      }
      const to = rule.targetPageId === "end" ? Infinity : def.pages.findIndex((p) => p.id === rule.targetPageId)
      if (to === -1) add(rule, "The jump target page no longer exists")
      else if (to <= from) add(rule, "Jumps can only go forward")
      if (asked.some((c) => (pageOf.get(c.fieldId) ?? Infinity) > from)) add(rule, "A jump can only check questions on its page or earlier")
    } else {
      const target = rule.targetFieldId ? def.fields[rule.targetFieldId] : undefined
      if (!target) {
        add(rule, "Choose the question this rule affects")
        continue
      }
      if (rule.action === "require" && LAYOUT.has(target.type)) add(rule, "Only questions can be made required")
      const targetIndex = order.indexOf(target.id)
      if (asked.some((c) => order.indexOf(c.fieldId) >= targetIndex)) add(rule, "Conditions can only check questions that come before the one they affect")
    }
  }

  for (const v of def.variables ?? []) if (!v.name.trim()) add(v, "Give this calculation a name")
  for (const c of def.calculations ?? []) {
    if (!variables.has(c.variableId)) add(c, "Choose what this step changes")
    if (c.fromFieldId) {
      const from = def.fields[c.fromFieldId]
      if (!from && !variables.has(c.fromFieldId)) add(c, "This step uses a question that no longer exists")
      else if (from && !isNumericSource(from)) add(c, "This question has no number to use")
    } else if (c.value === undefined) add(c, "Enter a number")
    else if (c.op === "divide" && c.value === 0) add(c, "A number can't be divided by zero")
    for (const message of conditionIssues(def, c.conditions ?? [])) add(c, message)
  }

  const endings = def.endings ?? []
  endings.forEach((e, i) => {
    if (!e.title.trim() && !e.redirectUrl) add(e, "Give this ending a title or a redirect link")
    if (e.redirectUrl && !isRedirectUrl(e.redirectUrl)) add(e, "Use a full link starting with https://")
    if ((e.conditions ?? []).length === 0 && i < endings.length - 1) add(e, "This ending has no conditions, so the ones after it are never shown")
    for (const message of conditionIssues(def, e.conditions ?? [], true)) add(e, message)
  })
  return issues
}
