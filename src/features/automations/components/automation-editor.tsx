"use client"

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { useUnsavedGuard } from "@/components/app/unsaved-guard"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ConditionsEditor } from "@/features/builder/components/conditions-editor"
import type { Form } from "@/features/forms/types"
import { useIntegrations } from "@/features/integrations/api"
import { usePeople } from "@/features/responses/components/assignee"
import { useResponseTags } from "@/features/responses/review"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useSaveAutomation, type Automation, type AutomationAction, type AutomationInput, type AutomationTrigger } from "../api"
import { ACTION_LABELS, TRIGGERS } from "../describe"
import { ActionFields, type ActionContext } from "./action-fields"

const MAX_ACTIONS = 10

export const NEW_ACTION: { [T in AutomationAction["type"]]: Extract<AutomationAction, { type: T }> } = {
  notify: { type: "notify", userIds: [] },
  email: { type: "email", to: [], subject: "New response to {{form}}", message: "", includeAnswers: true },
  send: { type: "send", integrationId: "", message: "" },
  tag: { type: "tag", tags: [] },
  stage: { type: "stage", stage: "in_progress" },
  assign: { type: "assign", userId: "" },
  task: { type: "task", title: "", notes: "", taskType: "todo", userId: null, dueInDays: 1 },
  lead: { type: "lead", tags: [] },
  approval: { type: "approval" },
}
export type AutomationDraft = AutomationInput & { id?: string }
export const emptyDraft = (name = "", types: AutomationAction["type"][] = []): AutomationDraft => ({
  name,
  trigger: "response.created",
  enabled: true,
  conditions: { match: "all", items: [] },
  actions: types.map((t) => NEW_ACTION[t]),
})
export const draftOf = ({ id, name, trigger, enabled, conditions, actions }: Automation): AutomationDraft => ({ id, name, trigger, enabled, conditions, actions })

function Editor({ form, initial, onDirty, onSaved }: { form: Form; initial: AutomationDraft; onDirty: (dirty: boolean) => void; onSaved: () => void }) {
  const { workspace } = useWorkspace()
  const save = useSaveAutomation(form.id)
  const people = usePeople()
  const integrations = useIntegrations(form.id, true).data ?? []
  const tags = useResponseTags(form.id).data?.map((t) => t.tag) ?? []
  // Keys keep each action's inputs in place while the list is reordered.
  const [keys, setKeys] = useState(() => initial.actions.map((_, i) => i))
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = (patch: Partial<AutomationDraft>) => {
    setDraft((d) => ({ ...d, ...patch }))
    onDirty(true)
  }
  /** Changes the list of actions; errors belong to positions, so they go. */
  const setActions = (actions: AutomationAction[], nextKeys: number[]) => {
    set({ actions })
    setKeys(nextKeys)
    setErrors({})
  }
  const move = (i: number, by: -1 | 1) => {
    const swap = <T,>(list: T[]) => list.map((x, j) => (j === i ? list[i + by]! : j === i + by ? list[i]! : x))
    setActions(swap(draft.actions), swap(keys))
  }
  const context: ActionContext = {
    def: form.schema,
    people,
    integrations,
    tags,
    integrationsLink: (
      <Link className="underline underline-offset-4" href={workspacePath(workspace.slug, `/forms/${form.id}/edit?integrations`)}>
        Add one
      </Link>
    ),
  }

  const submit = () => {
    setErrors({})
    save.mutate(draft, {
      onSuccess: () => {
        toast.success(draft.id ? "Automation saved" : "Automation is on")
        onSaved()
      },
      onError: (e) => {
        const issues = e instanceof ApiError ? e.fieldIssues : []
        if (issues.length) setErrors(Object.fromEntries(issues.map((i) => [i.path, i.message])))
        else toast.error(errorMessage(e))
      },
    })
  }
  /** Also finds "actions.0.to.1" for "to". */
  const errorAt = (path: string) => errors[path] ?? Object.entries(errors).find(([p]) => p.startsWith(`${path}.`))?.[1]

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Field data-invalid={errors.name ? true : undefined}>
        <FieldLabel htmlFor="automation-name">Name</FieldLabel>
        <Input
          id="automation-name"
          maxLength={100}
          placeholder="e.g. Big leads go to sales"
          value={draft.name}
          aria-invalid={errors.name ? true : undefined}
          onChange={(e) => set({ name: e.target.value })}
        />
        {errors.name && <FieldError>{errors.name}</FieldError>}
      </Field>

      <section aria-labelledby="automation-when" className="flex flex-col gap-2 rounded-xl border p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id="automation-when" className="text-sm font-semibold">
            When
          </h3>
          <Select value={draft.trigger} onValueChange={(v) => set({ trigger: v as AutomationTrigger })}>
            <SelectTrigger size="sm" aria-label="What starts it">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRIGGERS.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ConditionsEditor
          def={form.schema}
          item={{ match: draft.conditions.match, conditions: draft.conditions.items }}
          optional
          allowScore
          onChange={({ match, conditions }) => set({ conditions: { match, items: conditions } })}
        />
        {errorAt("conditions") && <FieldError>{errorAt("conditions")}</FieldError>}
      </section>

      <section aria-labelledby="automation-then" className="flex flex-col gap-3">
        <h3 id="automation-then" className="text-sm font-semibold">
          Then
        </h3>
        {draft.actions.map((a, i) => (
          <div key={keys[i]} role="group" aria-label={`Action ${i + 1}: ${ACTION_LABELS[a.type]}`} className="flex flex-col gap-3 rounded-xl border p-4">
            <div className="flex items-center gap-1">
              <p className="mr-auto text-sm font-medium">
                {i + 1}. {ACTION_LABELS[a.type]}
              </p>
              <Button type="button" variant="ghost" size="icon-xs" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUpIcon />
              </Button>
              <Button type="button" variant="ghost" size="icon-xs" aria-label="Move down" disabled={i === draft.actions.length - 1} onClick={() => move(i, 1)}>
                <ArrowDownIcon />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Remove action"
                onClick={() =>
                  setActions(
                    draft.actions.filter((_, j) => j !== i),
                    keys.filter((_, j) => j !== i),
                  )
                }
              >
                <Trash2Icon />
              </Button>
            </div>
            <ActionFields
              action={a}
              context={context}
              errorAt={(field) => errorAt(`actions.${i}.${field}`)}
              onChange={(next) => set({ actions: draft.actions.map((x, j) => (j === i ? next : x)) })}
            />
          </div>
        ))}
        {errors.actions && <FieldError>{errors.actions}</FieldError>}
        {draft.actions.length < MAX_ACTIONS && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="self-start">
                <PlusIcon data-icon="inline-start" /> Add action
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {(Object.keys(NEW_ACTION) as AutomationAction["type"][]).map((t) => (
                <DropdownMenuItem key={t} onSelect={() => setActions([...draft.actions, NEW_ACTION[t]], [...keys, Math.max(-1, ...keys) + 1])}>
                  {ACTION_LABELS[t]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </section>

      <SubmitButton pending={save.isPending}>{draft.id ? "Save changes" : "Turn on"}</SubmitButton>
    </form>
  )
}

/** Creates or changes one automation of a form. */
export function AutomationDialog({ form, draft, onClose }: { form: Form; draft: AutomationDraft | null; onClose: () => void }) {
  const [dirty, setDirty] = useState(false)
  const close = () => {
    setDirty(false)
    onClose()
  }
  const { requestClose, prompt } = useUnsavedGuard(draft !== null && dirty, close)
  return (
    <>
      <Dialog open={draft !== null} onOpenChange={(o) => !o && requestClose()}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit automation" : "New automation"}</DialogTitle>
            <DialogDescription>Runs at most once for each complete response to “{form.title}”. Spam is skipped.</DialogDescription>
          </DialogHeader>
          {draft && <Editor form={form} initial={draft} onDirty={setDirty} onSaved={close} />}
        </DialogContent>
      </Dialog>
      {prompt}
    </>
  )
}
