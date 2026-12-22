"use client"

import { PlusIcon, XIcon } from "lucide-react"
import { useId, useState } from "react"
import { SubmitButton } from "@/components/app/submit-button"
import { TagInput } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { fieldTitle } from "@/features/builder/fields/registry"
import { questionsOf } from "@/features/builder/components/conditions-editor"
import type { FormDefinition } from "@/features/forms/types"
import { ApiError, errorMessage } from "@/lib/api/errors"
import type { ConnectInput, Integration, IntegrationChanges, IntegrationType, WebhookInput } from "../api"
import { SERVICES, type MappingTarget } from "../catalog"

type Header = { name: string; value: string; /** Its value is stored, and stays unless a new one is typed. */ kept: boolean }
type Mapping = Record<string, string>
export type ConnectionBody = { kind: "webhook"; body: WebhookInput } | { kind: "connect"; body: ConnectInput } | { kind: "update"; body: IntegrationChanges }

const NONE = "none"
const MAX_HEADERS = 10
/** Which question types can fill a contact field, best guess first. */
const GUESS: Record<string, { types: string[]; words: RegExp }> = {
  email: { types: ["email"], words: /mail/i },
  phone: { types: ["phone"], words: /phone|mobile/i },
  firstname: { types: [], words: /first.?name|given.?name/i },
  fname: { types: [], words: /first.?name|given.?name/i },
  lastname: { types: [], words: /last.?name|surname|family.?name|\bname\b/i },
  lname: { types: [], words: /last.?name|surname|family.?name/i },
  company: { types: [], words: /company|organi[sz]ation|business/i },
}

function guess(def: FormDefinition, targets: MappingTarget[]): Mapping {
  const out: Mapping = {}
  for (const { id } of targets) {
    const rule = GUESS[id.toLowerCase()]
    const question =
      rule && questionsOf(def).find((q) => !Object.values(out).includes(q.id) && (rule.types.includes(q.type) || (q.type === "short_text" && rule.words.test(q.label))))
    if (question) out[id] = question.id
  }
  return out
}

function HeadersEditor({ value, onChange, error }: { value: Header[]; onChange: (headers: Header[]) => void; error?: string }) {
  const set = (i: number, patch: Partial<Header>) => onChange(value.map((h, j) => (j === i ? { ...h, ...patch } : h)))
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel>Extra headers</FieldLabel>
      <FieldDescription>For servers that ask for a key, like “Authorization”. Values are stored encrypted and not shown again.</FieldDescription>
      {value.map((h, i) => (
        <div key={i} className="flex gap-2">
          <Input
            className="h-8 font-mono text-xs"
            aria-label={`Header ${i + 1} name`}
            placeholder="Authorization"
            value={h.name}
            maxLength={100}
            onChange={(e) => set(i, { name: e.target.value, kept: false })}
          />
          <Input
            className="h-8 font-mono text-xs"
            type="password"
            autoComplete="off"
            aria-label={`Header ${i + 1} value`}
            placeholder={h.kept ? "Saved. Type to replace" : "Value"}
            value={h.value}
            maxLength={2000}
            onChange={(e) => set(i, { value: e.target.value })}
          />
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove header ${h.name || i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <XIcon />
          </Button>
        </div>
      ))}
      {value.length < MAX_HEADERS && (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => onChange([...value, { name: "", value: "", kept: false }])}>
          <PlusIcon data-icon="inline-start" /> Add header
        </Button>
      )}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

function MappingEditor({
  def,
  targets,
  value,
  onChange,
  errors,
}: {
  def: FormDefinition
  targets: MappingTarget[]
  value: Mapping
  onChange: (mapping: Mapping) => void
  errors: Record<string, string>
}) {
  const questions = questionsOf(def).filter((q) => q.type !== "file_upload" && q.type !== "signature")
  return (
    <Field>
      <FieldLabel>Which question holds what?</FieldLabel>
      <div className="flex flex-col gap-2">
        {targets.map((t, i) => {
          const error = errors[`config.mapping.${t.id}`] ?? errors[`mapping.${t.id}`] ?? (i === 0 ? (errors["config.mapping"] ?? errors.mapping) : undefined)
          return (
            <div key={t.id} className="grid items-center gap-1 sm:grid-cols-[9rem_1fr]">
              <span className="text-sm text-muted-foreground">
                {t.label}
                {i === 0 && " *"}
              </span>
              <Select
                value={value[t.id] ?? NONE}
                onValueChange={(q) => {
                  const next = { ...value }
                  if (q === NONE) delete next[t.id]
                  else next[t.id] = q
                  onChange(next)
                }}
              >
                <SelectTrigger size="sm" className="w-full" aria-label={t.label} aria-invalid={error ? true : undefined}>
                  <SelectValue placeholder="Question was removed" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{i === 0 ? "Choose a question" : "Leave out"}</SelectItem>
                  {questions.map((q) => (
                    <SelectItem key={q.id} value={q.id}>
                      <span className="truncate">{fieldTitle(q, def)}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {error && <p className="text-sm text-destructive sm:col-start-2">{error}</p>}
            </div>
          )
        })}
      </div>
    </Field>
  )
}

/** Connects a service, or changes an existing connection. */
export function ConnectionForm({
  type,
  integration,
  def,
  pending,
  onSubmit,
}: {
  type: IntegrationType
  integration?: Integration
  def: FormDefinition
  pending: boolean
  onSubmit: (input: ConnectionBody, onError: (e: unknown) => void) => void
}) {
  const service = SERVICES[type]
  const uid = useId()
  const [name, setName] = useState(integration?.name ?? "")
  const [text, setText] = useState<Record<string, string>>(() => ({ url: integration?.url ?? "" }))
  const [headers, setHeaders] = useState<Header[]>(() => (integration?.headerNames ?? []).map((n) => ({ name: n, value: "", kept: true })))
  const [mapping, setMapping] = useState<Mapping>(() => integration?.mapping ?? guess(def, service.targets ?? []))
  const [tags, setTags] = useState<string[]>([])
  const [doubleOptIn, setDoubleOptIn] = useState(false)
  const [everyResponse, setEveryResponse] = useState(!integration?.onlyAutomations)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // The address and key of an existing connection can change; what it writes to can't.
  const inputs = integration ? service.inputs.filter((i) => i.path === "url" || i.path === "secret") : service.inputs

  const submit = () => {
    const at = (path: string) => (text[path] ?? "").trim()
    const common = { name: name.trim() || undefined, onlyAutomations: !everyResponse }
    const headerList = headers.filter((h) => h.name.trim() || h.value).map((h) => ({ name: h.name.trim(), value: h.value || (h.kept ? null : "") }))
    const config = {
      ...Object.fromEntries(service.inputs.flatMap(({ path }) => (path.startsWith("config.") ? [[path.slice(7), at(path)]] : []))),
      ...(service.targets && { mapping }),
      ...(type === "mailchimp" && { tags, doubleOptIn }),
    }
    const input: ConnectionBody = integration
      ? {
          kind: "update",
          body: {
            name: name.trim(),
            onlyAutomations: !everyResponse,
            url: integration.url !== null && at("url") !== integration.url ? at("url") : undefined,
            secret: at("secret") || undefined,
            headers: type === "webhook" ? headerList : undefined,
            mapping: service.targets ? mapping : undefined,
          },
        }
      : type === "webhook"
        ? { kind: "webhook", body: { ...common, url: at("url"), headers: headerList } }
        : {
            kind: "connect",
            body: {
              ...common,
              type,
              ...(service.inputs.some((i) => i.path === "url") && { url: at("url") }),
              ...(service.inputs.some((i) => i.path === "secret") && { secret: at("secret") }),
              config,
            } as unknown as ConnectInput,
          }
    setErrors({})
    onSubmit(input, (e) => {
      const issues = e instanceof ApiError ? e.fieldIssues : []
      setErrors(issues.length ? Object.fromEntries(issues.map((i) => [i.path, i.message])) : { form: errorMessage(e) })
    })
  }

  const headerError = Object.entries(errors).find(([path]) => path.startsWith("headers"))?.[1]
  const shown = new Set([...inputs.map((i) => i.path as string), "name", "form"])
  const other = Object.entries(errors).find(([path]) => !shown.has(path) && !path.startsWith("headers") && !path.includes("mapping"))?.[1]

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <FieldGroup>
        {!integration && (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {service.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
        {inputs.map((input) => (
          <Field key={input.path} data-invalid={errors[input.path] ? true : undefined}>
            <FieldLabel htmlFor={`${uid}-${input.path}`}>
              {integration && input.secret ? `New ${input.label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}` : input.label}
            </FieldLabel>
            <Input
              id={`${uid}-${input.path}`}
              type={input.secret ? "password" : "text"}
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-xs"
              placeholder={integration && input.secret ? "Leave empty to keep the saved one" : input.placeholder}
              aria-invalid={errors[input.path] ? true : undefined}
              value={text[input.path] ?? ""}
              onChange={(e) => setText({ ...text, [input.path]: e.target.value })}
            />
            {errors[input.path] && <FieldError>{errors[input.path]}</FieldError>}
          </Field>
        ))}
        {service.targets && <MappingEditor def={def} targets={service.targets} value={mapping} onChange={setMapping} errors={errors} />}
        {type === "mailchimp" && !integration && (
          <>
            <Field>
              <FieldLabel htmlFor={`${uid}-tags`}>Tags in Mailchimp</FieldLabel>
              <TagInput id={`${uid}-tags`} label="Tags in Mailchimp" value={tags} onChange={setTags} max={10} maxLength={100} placeholder="Optional" />
            </Field>
            <Field orientation="horizontal" className="items-start justify-between">
              <div>
                <FieldLabel htmlFor={`${uid}-optin`}>Ask people to confirm</FieldLabel>
                <FieldDescription>Mailchimp emails them first, and adds them once they agree.</FieldDescription>
              </div>
              <Switch id={`${uid}-optin`} checked={doubleOptIn} onCheckedChange={setDoubleOptIn} />
            </Field>
          </>
        )}
        {type === "webhook" && <HeadersEditor value={headers} onChange={setHeaders} error={headerError} />}
        <Field data-invalid={errors.name ? true : undefined}>
          <FieldLabel htmlFor={`${uid}-name`}>Name</FieldLabel>
          <Input id={`${uid}-name`} maxLength={100} placeholder={`Optional, e.g. ${service.name} for the sales team`} value={name} onChange={(e) => setName(e.target.value)} />
          {errors.name && <FieldError>{errors.name}</FieldError>}
        </Field>
        {type !== "google_calendar" && (
          <Field orientation="horizontal" className="items-start justify-between">
            <div>
              <FieldLabel htmlFor={`${uid}-every`}>Send every new response</FieldLabel>
              <FieldDescription>Turn this off to send only the ones an automation picks.</FieldDescription>
            </div>
            <Switch id={`${uid}-every`} checked={everyResponse} onCheckedChange={setEveryResponse} />
          </Field>
        )}
        {(errors.form || other) && <FieldError>{errors.form ?? other}</FieldError>}
        <SubmitButton pending={pending}>{integration ? "Save changes" : `Connect ${type === "webhook" ? "webhook" : service.name}`}</SubmitButton>
      </FieldGroup>
    </form>
  )
}
