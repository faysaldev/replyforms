"use client"

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { TagInput } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useBuilderContext } from "@/features/builder/context"
import { useReportDirty, type TabProps } from "@/features/builder/components/settings-tab"
import { useFormAccess } from "@/features/folders/api"
import { personName, PersonLabel, usePeople } from "@/features/responses/components/assignee"
import { useMembers } from "@/features/workspaces/api"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { useApprovalFlow, useSaveApprovalFlow, type ApprovalFlow, type ApprovalStep } from "../api"

const MAX_STEPS = 10
type Draft = ApprovalFlow & { steps: ApprovalStep[] }

const newStep = (n: number): ApprovalStep => ({ id: crypto.randomUUID(), name: `Step ${n}`, approvers: [], rule: "any" })

/** Who can't open the form: a restricted one is only for admins and the people chosen for it. */
function useWithoutAccess(): ReadonlySet<string> {
  const { form } = useBuilderContext()
  const { workspace } = useWorkspace()
  const access = useFormAccess(form.id, true).data
  const members = useMembers(workspace.id).data ?? []
  if (!access?.restricted) return new Set()
  const allowed = new Set(access.members.map((m) => m.user.id))
  return new Set(members.filter((m) => m.role !== "OWNER" && m.role !== "ADMIN" && !allowed.has(m.userId)).map((m) => m.userId))
}

function StepEditor({ step, error, onChange }: { step: ApprovalStep; error: (field: string) => string | undefined; onChange: (step: ApprovalStep) => void }) {
  const people = usePeople()
  const outside = useWithoutAccess()
  const members = step.approvers.flatMap((a) => ("userId" in a ? [a.userId] : []))
  const emails = step.approvers.flatMap((a) => ("email" in a ? [a.email] : []))
  const set = (userIds: string[], addresses: string[]) => onChange({ ...step, approvers: [...userIds.map((userId) => ({ userId })), ...addresses.map((email) => ({ email }))] })
  // Someone who left stays in the list until taken out, so the step doesn't silently change.
  const gone = members.filter((id) => people.length > 0 && !people.some((p) => p.id === id))
  return (
    <>
      <Field data-invalid={error("name") ? true : undefined}>
        <FieldLabel htmlFor={`step-name-${step.id}`}>Name</FieldLabel>
        <Input id={`step-name-${step.id}`} className="h-8" maxLength={80} value={step.name} onChange={(e) => onChange({ ...step, name: e.target.value })} />
        {error("name") && <FieldError>{error("name")}</FieldError>}
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Who approves</legend>
        {people.map((p) => (
          <label key={p.id} className="flex items-center gap-2 text-sm">
            <Checkbox checked={members.includes(p.id)} onCheckedChange={(on) => set(on === true ? [...members, p.id] : members.filter((id) => id !== p.id), emails)} />
            <PersonLabel person={p} />
          </label>
        ))}
        {members.some((id) => outside.has(id)) && (
          <FieldDescription>
            {people
              .filter((p) => members.includes(p.id) && outside.has(p.id))
              .map(personName)
              .join(", ")}{" "}
            can&apos;t open this form. They can still approve, and see the answers that aren&apos;t sensitive.
          </FieldDescription>
        )}
        {gone.map((id) => (
          <label key={id} className="flex items-center gap-2 text-sm text-destructive">
            <Checkbox
              checked
              onCheckedChange={() =>
                set(
                  members.filter((m) => m !== id),
                  emails,
                )
              }
            />{" "}
            Someone who left the workspace
          </label>
        ))}
        <TagInput
          label="Other people's email addresses"
          placeholder="Others: name@company.com, then Enter"
          value={emails}
          maxLength={320}
          onChange={(next) => set(members, next)}
        />
        {error("approvers") && <FieldError>{error("approvers")}</FieldError>}
      </fieldset>
      {step.approvers.length > 1 && (
        <Field>
          <FieldLabel htmlFor={`step-rule-${step.id}`}>Goes on when</FieldLabel>
          <Select value={step.rule} onValueChange={(rule) => onChange({ ...step, rule: rule as ApprovalStep["rule"] })}>
            <SelectTrigger id={`step-rule-${step.id}`} size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">One of them approves</SelectItem>
              <SelectItem value="all">Everyone approves</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      )}
    </>
  )
}

function FlowForm({ formId, saved, readOnly, onDirty }: { formId: string; saved: ApprovalFlow; readOnly: boolean } & TabProps) {
  const save = useSaveApprovalFlow(formId)
  const [base, setBase] = useState<Draft>({ ...saved, steps: saved.steps ?? [] })
  const [flow, setFlow] = useState(base)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const dirty = JSON.stringify(flow) !== JSON.stringify(base)
  useReportDirty("approval", dirty, onDirty)

  const change = (patch: Partial<Draft>) => {
    setFlow((f) => ({ ...f, ...patch }))
    setErrors({})
  }
  const move = (i: number, by: -1 | 1) => {
    const steps = [...flow.steps]
    ;[steps[i], steps[i + by]] = [steps[i + by]!, steps[i]!]
    change({ steps })
  }
  const errorAt = (path: string) => errors[path] ?? Object.entries(errors).find(([p]) => p.startsWith(`${path}.`))?.[1]

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(flow, {
          onSuccess: () => {
            setBase(flow)
            toast.success(flow.enabled ? "Approval is on" : "Approval settings saved")
          },
          onError: (err) => {
            const issues = err instanceof ApiError ? err.fieldIssues : []
            if (issues.length) setErrors(Object.fromEntries(issues.map((i) => [i.path, i.message])))
            else toast.error(errorMessage(err))
          },
        })
      }}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <Field orientation="horizontal" className="items-start justify-between">
            <div>
              <FieldLabel htmlFor="approval-enabled">Responses need approval</FieldLabel>
              <FieldDescription>People get an email with the answers and can approve or reject there, without an account. Sensitive answers are left out.</FieldDescription>
            </div>
            <Switch
              id="approval-enabled"
              checked={flow.enabled}
              disabled={readOnly}
              onCheckedChange={(enabled) => change({ enabled, steps: enabled && flow.steps.length === 0 ? [newStep(1)] : flow.steps })}
            />
          </Field>
          {flow.enabled && (
            <>
              <Field orientation="horizontal" className="items-start justify-between">
                <div>
                  <FieldLabel htmlFor="approval-automatic">Start with every new response</FieldLabel>
                  <FieldDescription>Off: someone starts it from the response, or an automation does.</FieldDescription>
                </div>
                <Switch id="approval-automatic" checked={flow.automatic} disabled={readOnly} onCheckedChange={(automatic) => change({ automatic })} />
              </Field>
              <ol className="flex flex-col gap-3">
                {flow.steps.map((step, i) => (
                  <li key={step.id} className="flex flex-col gap-4 rounded-xl border p-4">
                    <div className="flex items-center gap-1">
                      <p className="mr-auto text-sm font-semibold">{i + 1}.</p>
                      <Button type="button" variant="ghost" size="icon-xs" aria-label={`Move ${step.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUpIcon />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-xs" aria-label={`Move ${step.name} down`} disabled={i === flow.steps.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDownIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove ${step.name}`}
                        onClick={() => change({ steps: flow.steps.filter((s) => s !== step) })}
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                    <StepEditor
                      step={step}
                      error={(field) => errorAt(`steps.${i}.${field}`)}
                      onChange={(next) => change({ steps: flow.steps.map((s) => (s === step ? next : s)) })}
                    />
                  </li>
                ))}
              </ol>
              {errors.steps && <FieldError>{errors.steps}</FieldError>}
              {flow.steps.length < MAX_STEPS && !readOnly && (
                <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => change({ steps: [...flow.steps, newStep(flow.steps.length + 1)] })}>
                  <PlusIcon data-icon="inline-start" /> Add step
                </Button>
              )}
              <FieldDescription>Steps run in this order. One rejection ends it. The response moves to “Waiting”, then “Done” or “Declined”.</FieldDescription>
            </>
          )}
          {!readOnly && (
            <SubmitButton pending={save.isPending} disabled={!dirty} className="w-full">
              Save approval settings
            </SubmitButton>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  )
}

/** Who says yes or no to responses, in which order. */
export function ApprovalTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const flow = useApprovalFlow(form.id)
  if (flow.isError) return <p className="text-sm text-destructive">{errorMessage(flow.error)}</p>
  if (!flow.data) return <Skeleton className="h-32" />
  return <FlowForm formId={form.id} saved={flow.data} readOnly={readOnly} onDirty={onDirty} />
}
