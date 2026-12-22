"use client"

import { PlusIcon, WorkflowIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { useForms } from "@/features/forms/api"
import { usePeople } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useWorkspaceAutomations, type Automation } from "../api"
import { automationSentence } from "../describe"
import { AutomationRow } from "./automation-row"

function NewAutomation() {
  const { workspace } = useWorkspace()
  const list = useForms(workspace.id, { status: "active", q: "" })
  const forms = list.data?.pages.flatMap((p) => p.forms) ?? []
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={forms.length === 0}>
          <PlusIcon data-icon="inline-start" /> New automation
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-64 overflow-y-auto">
        <DropdownMenuLabel>For which form?</DropdownMenuLabel>
        {forms.map((f) => (
          <DropdownMenuItem key={f.id} asChild>
            <Link href={workspacePath(workspace.slug, `/forms/${f.id}/automations?new`)}>
              <span className="truncate">{f.title}</span>
            </Link>
          </DropdownMenuItem>
        ))}
        {list.hasNextPage && (
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault()
              void list.fetchNextPage()
            }}
          >
            Show more forms
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Every automation in the workspace, by form. */
export function WorkspaceAutomationsView() {
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const people = usePeople()
  const list = useWorkspaceAutomations(workspace.id)
  const groups = new Map<string, Automation[]>()
  for (const a of list.data ?? []) groups.set(a.formId, [...(groups.get(a.formId) ?? []), a])
  const path = (formId: string, query = "") => workspacePath(workspace.slug, `/forms/${formId}/automations${query}`)

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageHeader title="Automations" description="When a response arrives, sort it, assign it and tell people automatically." actions={can("EDITOR") && <NewAutomation />} />
      {list.isError ? (
        <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
      ) : list.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : groups.size === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border py-16 text-center">
          <WorkflowIcon className="size-6 text-muted-foreground" />
          <p className="font-medium">No automations yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            For example: when “Budget” is at least 10,000, tag the response “big lead”, assign it to Sales and post it in Slack.
          </p>
        </div>
      ) : (
        [...groups].map(([formId, automations]) => (
          <section key={formId} aria-labelledby={`form-${formId}`} className="flex flex-col gap-3">
            <h2 id={`form-${formId}`} className="text-sm font-semibold">
              <Link href={path(formId)} className="inline-block max-md:py-1.5 underline-offset-4 hover:underline">
                {automations[0]!.formTitle}
              </Link>
            </h2>
            <ul className="flex flex-col gap-3">
              {automations.map((a) => (
                <AutomationRow key={a.id} automation={a} sentence={automationSentence(a, { people })} onEdit={() => router.push(path(formId, `?edit=${a.id}`))} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
