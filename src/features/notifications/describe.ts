import { workspacePath } from "@/lib/navigation"
import type { Notification } from "./api"

const quoted = (text: string | undefined, fallback: string) => (text ? `“${text}”` : fallback)

/** One notification in words, and where a click leads. */
export function describeNotification({ type, count, data, workspace }: Notification): { title: string; detail: string | null; href: string | null } {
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
