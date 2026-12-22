"use client"

import { BellIcon, ListTodoIcon, MailIcon, PlusIcon, SendIcon, UserCheckIcon, WorkflowIcon, type LucideIcon } from "lucide-react"
import { useParams, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useForm } from "@/features/forms/api"
import { FormPageHeader } from "@/features/forms/components/form-page-header"
import { useIntegrations } from "@/features/integrations/api"
import { usePeople } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { useFormAutomations, type AutomationAction } from "../api"
import { automationSentence } from "../describe"
import { AutomationDialog, draftOf, emptyDraft, type AutomationDraft } from "./automation-editor"
import { AutomationRow } from "./automation-row"

const IDEAS: { icon: LucideIcon; name: string; text: string; actions: AutomationAction["type"][] }[] = [
  { icon: UserCheckIcon, name: "Sort and assign", text: "Tag a response and give it to someone", actions: ["tag", "assign"] },
  { icon: SendIcon, name: "Tell the team", text: "Post it in Slack, Discord or another tool", actions: ["send"] },
  { icon: MailIcon, name: "Send an email", text: "To a colleague, or back to the respondent", actions: ["email"] },
  { icon: ListTodoIcon, name: "Follow up", text: "Add a task for every person who needs an answer", actions: ["task"] },
  { icon: BellIcon, name: "Raise a flag", text: "Notify people about answers that matter", actions: ["notify"] },
]

/** What happens by itself when a response to this form arrives. */
export function AutomationsView() {
  const { formId } = useParams<{ formId: string }>()
  const params = useSearchParams()
  const { can } = useWorkspace()
  const editor = can("EDITOR")
  const form = useForm(formId).data
  const list = useFormAutomations(formId)
  const integrations = useIntegrations(formId, editor).data
  const people = usePeople()
  const [editing, setEditing] = useState<AutomationDraft | null>(null)

  // Links from the workspace's list: ?new opens an empty one, ?edit=<id> that one.
  const wanted = params.has("new") ? "new" : params.get("edit")
  const [opened, setOpened] = useState<string | null>(null)
  if (editor && wanted && wanted !== opened && list.data) {
    setOpened(wanted)
    const found = list.data.find((a) => a.id === wanted)
    if (found) setEditing(draftOf(found))
    else if (wanted === "new") setEditing(emptyDraft())
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <FormPageHeader formId={formId} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">When a response arrives, is approved or gets paid, the next steps happen by themselves.</p>
        {editor && Boolean(list.data?.length) && (
          <Button onClick={() => setEditing(emptyDraft())}>
            <PlusIcon data-icon="inline-start" /> New automation
          </Button>
        )}
      </div>
      {list.isError ? (
        <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
      ) : !list.data || !form ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : list.data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {list.data.map((a) => (
            <AutomationRow key={a.id} automation={a} sentence={automationSentence(a, { def: form.schema, people, integrations })} onEdit={() => setEditing(draftOf(a))} />
          ))}
        </ul>
      ) : editor ? (
        <section aria-label="Ideas" className="flex flex-col gap-3">
          <ul className="grid gap-3 sm:grid-cols-2">
            {IDEAS.map(({ icon: Icon, name, text, actions }) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => setEditing(emptyDraft(name, actions))}
                  className="flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    <span className="block text-sm font-medium">{name}</span>
                    <span className="block text-sm text-muted-foreground">{text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="outline" className="self-start" onClick={() => setEditing(emptyDraft())}>
            <PlusIcon data-icon="inline-start" /> Start from scratch
          </Button>
        </section>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border py-16 text-center text-sm text-muted-foreground">
          <WorkflowIcon className="size-6" /> No automations yet. An editor can add them.
        </div>
      )}
      {form && <AutomationDialog form={form} draft={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
