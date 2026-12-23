"use client"

import { useId, type ReactNode } from "react"
import { TagInput } from "@/components/app/tag-input"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TokenTextarea, textTokens } from "@/features/builder/components/token-input"
import { fieldTitle } from "@/features/builder/fields/registry"
import { orderedFields } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import type { Integration } from "@/features/integrations/api"
import { integrationName, takesMessage } from "@/features/integrations/catalog"
import { LeadStageSelect } from "@/features/leads/components/lead-stage"
import { TASK_TYPES } from "@/features/tasks/types"
import { PersonLabel } from "@/features/responses/components/assignee"
import { StageSelect } from "@/features/responses/components/stage"
import type { Person } from "@/features/responses/review"
import type { AutomationAction } from "../api"

const NONE = "none"

export interface ActionContext {
  def: FormDefinition
  people: Person[]
  integrations: Integration[]
  tags: string[]
  /** Opens the form's integrations. */
  integrationsLink: ReactNode
}

function Row({ label, error, hint, children }: { label: string; error?: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children(id)}
      {hint && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

function PersonSelect({ id, people, value, none, onChange }: { id: string; people: Person[]; value: string | null; none: string; onChange: (userId: string | null) => void }) {
  return (
    <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? null : v)}>
      <SelectTrigger id={id} size="sm" className="w-full">
        <SelectValue placeholder="Left the workspace" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{none}</SelectItem>
        {people.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            <PersonLabel person={p} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Answers that may leave the app: sensitive ones are always left out. */
const safeTokens = (def: FormDefinition) => textTokens(def, { atEnd: true }).filter((t) => !def.fields[t.id]?.sensitive && def.fields[t.id]?.type !== "file_upload")

export function ActionFields({
  action: a,
  onChange,
  errorAt,
  context,
}: {
  action: AutomationAction
  onChange: (action: AutomationAction) => void
  errorAt: (field: string) => string | undefined
  context: ActionContext
}) {
  const { def, people, integrations, tags, integrationsLink } = context

  switch (a.type) {
    case "email": {
      const questions = orderedFields(def).filter((f) => f.type === "email")
      return (
        <>
          <Row label="To" error={errorAt("to")}>
            {(id) => (
              <TagInput
                id={id}
                label="Email addresses"
                placeholder="name@company.com, then Enter"
                value={a.to}
                max={5}
                maxLength={320}
                suggestions={people.map((p) => p.email)}
                invalid={Boolean(errorAt("to"))}
                onChange={(to) => onChange({ ...a, to })}
              />
            )}
          </Row>
          {questions.length > 0 && (
            <Row label="Also to the respondent" error={errorAt("toFieldId")} hint="They get at most one email an hour from this automation.">
              {(id) => (
                <Select value={a.toFieldId ?? NONE} onValueChange={(v) => onChange({ ...a, toFieldId: v === NONE ? undefined : v })}>
                  <SelectTrigger id={id} size="sm" className="w-full">
                    <SelectValue placeholder="Question was removed" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>No</SelectItem>
                    {questions.map((q) => (
                      <SelectItem key={q.id} value={q.id}>
                        <span className="truncate">The address in “{fieldTitle(q, def)}”</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Row>
          )}
          <Row label="Subject" error={errorAt("subject")}>
            {(id) => (
              <TokenTextarea
                id={id}
                singleLine
                maxLength={200}
                def={def}
                tokens={safeTokens(def)}
                value={a.subject}
                aria-invalid={errorAt("subject") ? true : undefined}
                onChange={(subject) => onChange({ ...a, subject })}
              />
            )}
          </Row>
          <Row label="Message" error={errorAt("message")}>
            {(id) => <TokenTextarea id={id} rows={4} maxLength={5000} def={def} tokens={safeTokens(def)} value={a.message} onChange={(message) => onChange({ ...a, message })} />}
          </Row>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={a.includeAnswers} onCheckedChange={(v) => onChange({ ...a, includeAnswers: v === true })} /> Add the answers below the message
          </label>
        </>
      )
    }
    case "send": {
      // The calendar only takes appointments, by itself.
      const targets = integrations.filter((i) => i.type !== "google_calendar")
      const target = targets.find((i) => i.id === a.integrationId)
      return (
        <>
          <Row
            label="Where"
            error={errorAt("integrationId")}
            hint={
              targets.length === 0 ? (
                <>This form has no integrations yet. {integrationsLink}</>
              ) : target && !target.onlyAutomations ? (
                "It already gets every response. Turn off “Send every new response” in its settings to only send these."
              ) : undefined
            }
          >
            {(id) => (
              <Select value={target ? a.integrationId : ""} onValueChange={(integrationId) => onChange({ ...a, integrationId })} disabled={targets.length === 0}>
                <SelectTrigger id={id} size="sm" className="w-full" aria-invalid={errorAt("integrationId") ? true : undefined}>
                  <SelectValue placeholder="Choose an integration" />
                </SelectTrigger>
                <SelectContent>
                  {targets.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      <span className="truncate">
                        {integrationName(i)}
                        {!i.enabled && " (paused)"}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Row>
          {target && takesMessage(target.type) && (
            <Row label="Message" error={errorAt("message")} hint="Leave empty to post the answers.">
              {(id) => <TokenTextarea id={id} rows={2} maxLength={1500} def={def} tokens={safeTokens(def)} value={a.message} onChange={(message) => onChange({ ...a, message })} />}
            </Row>
          )}
        </>
      )
    }
    case "tag":
      return (
        <Row label="Tags" error={errorAt("tags")}>
          {(id) => (
            <TagInput id={id} label="Tags" value={a.tags} max={10} suggestions={tags} invalid={Boolean(errorAt("tags"))} onChange={(next) => onChange({ ...a, tags: next })} />
          )}
        </Row>
      )
    case "stage":
      return <Row label="Stage">{(id) => <StageSelect id={id} value={a.stage} onChange={(stage) => onChange({ ...a, stage })} />}</Row>
    case "assign":
      return (
        <Row label="Person" error={errorAt("userId")} hint="They get a notification.">
          {(id) => (
            <Select value={people.some((p) => p.id === a.userId) ? a.userId : ""} onValueChange={(userId) => onChange({ ...a, userId })}>
              <SelectTrigger id={id} size="sm" className="w-full" aria-invalid={errorAt("userId") ? true : undefined}>
                <SelectValue placeholder="Choose a person" />
              </SelectTrigger>
              <SelectContent>
                {people.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <PersonLabel person={p} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Row>
      )
    case "task":
      return (
        <>
          <Row label="What has to be done?" error={errorAt("title")}>
            {(id) => (
              <TokenTextarea
                id={id}
                singleLine
                maxLength={200}
                def={def}
                tokens={safeTokens(def)}
                placeholder="e.g. Call back"
                value={a.title}
                aria-invalid={errorAt("title") ? true : undefined}
                onChange={(title) => onChange({ ...a, title })}
              />
            )}
          </Row>
          <div className="grid gap-3 sm:grid-cols-3">
            <Row label="Type">
              {(id) => (
                <Select value={a.taskType} onValueChange={(v) => onChange({ ...a, taskType: v as typeof a.taskType })}>
                  <SelectTrigger id={id} size="sm" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_TYPES.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Row>
            <Row label="For" error={errorAt("userId")}>
              {(id) => <PersonSelect id={id} people={people} value={a.userId} none="Nobody yet" onChange={(userId) => onChange({ ...a, userId })} />}
            </Row>
            <Row label="Due" error={errorAt("dueInDays")}>
              {(id) => (
                <Select value={String(a.dueInDays)} onValueChange={(v) => onChange({ ...a, dueInDays: v === "null" ? null : Number(v) })}>
                  <SelectTrigger id={id} size="sm" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="null">No date</SelectItem>
                    {[...new Set([0, 1, 2, 3, 7, 14, 30, ...(a.dueInDays === null ? [] : [a.dueInDays])])]
                      .sort((x, y) => x - y)
                      .map((d) => (
                        <SelectItem key={d} value={String(d)}>
                          {d === 0 ? "The same day" : d === 1 ? "After 1 day" : `After ${d} days`}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              )}
            </Row>
          </div>
        </>
      )
    case "lead":
      return (
        <>
          <p className="text-sm text-muted-foreground">The contact the response belongs to. It is added by itself when an email question has “Save to contact as: Email”.</p>
          {errorAt("type") && <FieldError>{errorAt("type")}</FieldError>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Row label="Stage" error={errorAt("stage")}>
              {(id) => <LeadStageSelect id={id} keep="Leave as it is" value={a.stage} onChange={(stage) => onChange({ ...a, stage })} />}
            </Row>
            <Row label="Owner" error={errorAt("userId")}>
              {(id) => (
                <PersonSelect id={id} people={people} value={a.userId ?? null} none="Leave as it is" onChange={(userId) => onChange({ ...a, userId: userId ?? undefined })} />
              )}
            </Row>
          </div>
          <Row label="Tags" error={errorAt("tags")}>
            {(id) => <TagInput id={id} label="Tags" value={a.tags} onChange={(next) => onChange({ ...a, tags: next })} />}
          </Row>
        </>
      )
    case "approval":
      return (
        <>
          <p className="text-sm text-muted-foreground">
            Starts the steps in the form&apos;s settings, under Approval. Turn off “Start with every new response” there, so only this automation starts them.
          </p>
          {errorAt("type") && <FieldError>{errorAt("type")}</FieldError>}
        </>
      )
    case "notify":
      return (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">People</legend>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={a.userIds.length === 0} onCheckedChange={() => onChange({ ...a, userIds: [] })} /> Everyone in the workspace
          </label>
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={a.userIds.includes(p.id)}
                onCheckedChange={(on) => onChange({ ...a, userIds: on === true ? [...a.userIds, p.id] : a.userIds.filter((id) => id !== p.id) })}
              />
              <PersonLabel person={p} />
            </label>
          ))}
        </fieldset>
      )
  }
}
