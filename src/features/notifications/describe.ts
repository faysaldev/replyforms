import { workspacePath } from "@/lib/navigation"
import type { Notification } from "./api"

const quoted = (text: string | undefined, fallback: string) => (text ? `“${text}”` : fallback)

/** Types whose title says how many there are. */
const COUNTED: ReadonlySet<Notification["type"]> = new Set(["response", "assigned", "task"] as const)

/** One notification in words, and where a click leads. */
export function describeNotification(n: Notification): { title: string; detail: string | null; href: string | null; /** It happened more than once, and the title doesn't say so. */ repeats: boolean } {
  return { ...describe(n), repeats: n.count > 1 && !COUNTED.has(n.type) }
}

function describe({ type, count, data, workspace }: Notification): { title: string; detail: string | null; href: string | null } {
  const form = quoted(data.formTitle, "a form")
  const by = data.byName ?? "Someone"
  const base = workspace && data.formId ? workspacePath(workspace.slug, `/forms/${data.formId}`) : null
  const response = base && `${base}/responses${data.submissionId && count === 1 ? `?response=${data.submissionId}` : ""}`

  switch (type) {
    case "response":
      return { title: count === 1 ? `New response to ${form}` : `${count.toLocaleString("en")} new responses to ${form}`, detail: data.excerpt ?? null, href: response }
    case "assigned":
      return {
        // Without a name, an automation did it.
        title: `${data.byName ? `${data.byName} assigned you` : "You were assigned"} ${count === 1 ? "a response" : `${count.toLocaleString("en")} responses`} to ${form}`,
        detail: null,
        href: base && (count === 1 ? response : `${base}/responses?assignee=me`),
      }
    case "task":
    case "task_due": {
      const about = data.leadName ?? (data.formTitle && `Response to ${form}`) ?? null
      const page = workspace && workspacePath(workspace.slug, data.leadId ? `/leads?contact=${data.leadId}` : "/tasks?assignee=me")
      if (type === "task") return { title: count === 1 ? `${data.byName ? `${by} gave you a task` : "New task for you"}: ${data.taskTitle ?? ""}` : `${count.toLocaleString("en")} new tasks for you`, detail: count === 1 ? about : null, href: page }
      return { title: `Task due: ${data.taskTitle ?? ""}`, detail: about, href: page }
    }
    case "approval":
      return { title: `Your approval is needed: response to ${form}`, detail: null, href: workspace && workspacePath(workspace.slug, "/approvals") }
    case "approval_done":
      return { title: `Response to ${form} was ${data.approved ? "approved" : "rejected"}`, detail: data.byName ? `By ${data.byName}` : null, href: response }
    case "note":
      return { title: `${by} wrote a note on a response to ${form}`, detail: data.excerpt ?? null, href: response }
    case "automation":
      // A failure has a reason; the "notify" action doesn't.
      return data.automationId
        ? { title: `The automation ${quoted(data.automationName, "for your form")} failed`, detail: data.excerpt ?? null, href: base && `${base}/automations` }
        : { title: `${data.automationName ?? "An automation"}: new response to ${form}`, detail: data.excerpt ?? null, href: response }
    case "integration":
      return {
        title: `${data.integrationName ?? "An integration"} was paused for ${form}`,
        detail: data.excerpt ?? "Too many deliveries failed in a row.",
        href: base && `${base}/edit?integrations`,
      }
  }
}
