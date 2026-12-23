import type { Person } from "@/features/responses/review"
import { stageOf } from "@/features/responses/types"
import type { FormDefinition } from "@/features/forms/types"
import { integrationName } from "@/features/integrations/catalog"
import type { Integration } from "@/features/integrations/api"
import { plainLabel } from "@/features/logic/piping"
import { conditionsText } from "@/features/logic/sentence"
import { leadStageOf } from "@/features/leads/types"
import type { Automation, AutomationAction, AutomationTrigger } from "./api"

export const ACTION_LABELS: Record<AutomationAction["type"], string> = {
  notify: "Notify people in the app",
  email: "Send an email",
  send: "Send to an integration",
  tag: "Add tags",
  stage: "Set the stage",
  assign: "Assign to someone",
  task: "Add a task",
  lead: "Update the contact",
  approval: "Ask for approval",
}

export const TRIGGERS: { id: AutomationTrigger; label: string; every: string }[] = [
  { id: "response.created", label: "a response arrives", every: "Every response" },
  { id: "approval.approved", label: "a response is approved", every: "Every approved response" },
  { id: "approval.rejected", label: "a response is rejected", every: "Every rejected response" },
  { id: "payment.paid", label: "a payment arrives", every: "Every paid response" },
]
export const triggerOf = (id: AutomationTrigger) => TRIGGERS.find((t) => t.id === id)!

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
    case "task":
      return `add the task “${plainLabel(def ?? { fields: {}, variables: [] }, a.title)}”${a.userId ? ` for ${person(a.userId)}` : ""}`
    case "lead":
      return [a.stage ? `move the contact to ${leadStageOf(a.stage).label}` : "", a.userId ? `give the contact to ${person(a.userId)}` : "", a.tags.length ? `tag the contact ${a.tags.map((t) => `“${t}”`).join(", ")}` : ""].filter(Boolean).join(", ")
    case "approval":
      return "ask for approval"
    case "notify":
      return `notify ${a.userIds.length ? a.userIds.map(person).join(", ") : "everyone"}`
  }
}

/** When “Role” is “Manager”: tag “lead”, then assign to Sam. */
export function automationSentence(a: Pick<Automation, "trigger" | "conditions" | "actions">, names: Names): string {
  const { items, match } = a.conditions
  const { every, label } = triggerOf(a.trigger)
  const start = a.trigger === "response.created" ? "When" : `When ${label} and`
  const when =
    items.length === 0
      ? every
      : names.def
        ? `${start} ${conditionsText(names.def, { match, conditions: items })}`
        : `${start} ${items.length === 1 ? "a condition is" : `${match} of ${items.length} conditions are`} met`
  return `${when}: ${a.actions.map((x) => actionText(x, names)).join(", then ")}.`
}
