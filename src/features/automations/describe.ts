import type { Person } from "@/features/responses/review"
import { stageOf } from "@/features/responses/types"
import type { FormDefinition } from "@/features/forms/types"
import { integrationName } from "@/features/integrations/catalog"
import type { Integration } from "@/features/integrations/api"
import { conditionsText } from "@/features/logic/sentence"
import type { Automation, AutomationAction } from "./api"

export const ACTION_LABELS: Record<AutomationAction["type"], string> = {
  notify: "Notify people in the app",
  email: "Send an email",
  send: "Send to an integration",
  tag: "Add tags",
  stage: "Set the stage",
  assign: "Assign to someone",
}

interface Names {
  def?: FormDefinition
  people?: Person[]
  /** Unknown to people who can't manage integrations. */
  integrations?: Integration[]
}

function actionText(a: AutomationAction, { def, people = [], integrations = [] }: Names): string {
  const person = (id: string) => {
    const p = people.find((x) => x.id === id)
    return p ? p.name || p.email : "someone"
  }
  switch (a.type) {
    case "email": {
      const field = a.toFieldId ? def?.fields[a.toFieldId] : undefined
      return `email ${[...a.to, ...(a.toFieldId ? [field ? `the address in “${field.label}”` : "the respondent"] : [])].join(", ")}`
    }
    case "send": {
      const target = integrations.find((i) => i.id === a.integrationId)
      return `send to ${target ? integrationName(target) : "an integration"}`
    }
    case "tag":
      return `tag ${a.tags.map((t) => `“${t}”`).join(", ")}`
    case "stage":
      return `move to ${stageOf(a.stage).label}`
    case "assign":
      return `assign to ${person(a.userId)}`
    case "notify":
      return `notify ${a.userIds.length ? a.userIds.map(person).join(", ") : "everyone"}`
  }
}

/** When “Role” is “Manager”: tag “lead”, then assign to Sam. */
export function automationSentence(a: Pick<Automation, "conditions" | "actions">, names: Names): string {
  const { items, match } = a.conditions
  const when =
    items.length === 0
      ? "Every response"
      : names.def
        ? `When ${conditionsText(names.def, { match, conditions: items })}`
        : `When ${items.length === 1 ? "a condition is" : `${match} of ${items.length} conditions are`} met`
  return `${when}: ${a.actions.map((x) => actionText(x, names)).join(", then ")}.`
}
