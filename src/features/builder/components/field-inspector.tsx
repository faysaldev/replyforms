"use client"

import { CopyIcon, Trash2Icon, XIcon } from "lucide-react"
import { useId, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import type { FieldValidation, FormField, LeadMapping } from "@/features/forms/types"
import { newAppointment } from "@/features/logic/appointment"
import { pipingIssue } from "@/features/logic/piping"
import { useBuilderContext } from "../context"
import { PREFILLABLE_TYPES } from "@/features/public/prefill"
import { CHOICE_TYPES, CURRENCIES, FIELD_REGISTRY, GRADABLE_TYPES, LEAD_MAPPABLE, PLACEHOLDER_TYPES, TEXT_TYPES } from "../fields/registry"
import { duplicateField, orderedFields, removeField, updateField } from "../lib/definition"
import { useBuilder, useBuilderStoreApi } from "../store"
import { AppointmentSettings } from "./appointment-settings"
import { OptionsEditor } from "./options-editor"
import { TokenTextarea, textTokens } from "./token-input"

/** Options that can carry points for calculations (product lists always have a price). */
const SCORABLE = new Set<FormField["type"]>(["single_choice", "multi_choice", "dropdown", "multi_select", "picture_choice", "matrix"])
const OPTION_NOUN: Partial<Record<FormField["type"], string>> = { matrix: "column", product_list: "product" }
const LINK_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/
const LEAD_LABEL: Record<LeadMapping, string> = { name: "Name", email: "Email", phone: "Phone", company: "Company" }

function Row({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

/** Number input where empty means "no limit" (undefined). */
function NumberInput({ value, onChange, min, max, label }: { value?: number; onChange: (v: number | undefined) => void; min?: number; max?: number; label: string }) {
  return (
    <Input
      type="number"
      inputMode="numeric"
      aria-label={label}
      className="h-8"
      min={min}
      max={max}
      value={value ?? ""}
      placeholder="—"
      onChange={(e) => {
        const n = e.target.value === "" ? undefined : Number(e.target.value)
        onChange(n === undefined || Number.isNaN(n) ? undefined : n)
      }}
    />
  )
}

function RangeRow({ label, minLabel, maxLabel, min, max, onMin, onMax }: { label: string; minLabel: string; maxLabel: string; min?: number; max?: number; onMin: (v?: number) => void; onMax: (v?: number) => void }) {
  return (
    <Row label={label}>
      <div className="grid grid-cols-2 gap-2">
        <NumberInput label={minLabel} value={min} onChange={onMin} min={0} />
        <NumberInput label={maxLabel} value={max} onChange={onMax} min={0} />
      </div>
    </Row>
  )
}

const cleanValidation = (v: FieldValidation): FieldValidation | undefined => {
  const entries = Object.entries(v).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0))
  return entries.length ? (Object.fromEntries(entries) as FieldValidation) : undefined
}

/** Right answer, points and feedback of one quiz question. */
function QuizSettings({ field, onChange, disabled }: { field: FormField; onChange: (quiz: FormField["quiz"], key: string) => void; disabled?: boolean }) {
  const id = useId()
  const quiz = field.quiz ?? { points: 1, correct: [] }
  const set = (patch: Partial<typeof quiz>, key: string) => onChange({ ...quiz, ...patch }, key)
  const several = field.type === "multi_choice" || field.type === "multi_select" || (field.type === "picture_choice" && field.multiple)

  return (
    <section aria-label="Quiz" className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-3">
      <Row
        label={several ? "Right answers" : "Right answer"}
        htmlFor={field.options ? undefined : id}
        hint={several ? "People must pick exactly these." : field.type === "short_text" ? "One per line if several spellings are fine. Capital letters don't matter." : undefined}
      >
        {field.options ? (
          <div className="flex flex-col gap-1.5">
            {field.options.map((o) => (
              <label key={o.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  disabled={disabled}
                  checked={quiz.correct.includes(o.id)}
                  onCheckedChange={(on) => set({ correct: on ? (several ? [...quiz.correct, o.id] : [o.id]) : quiz.correct.filter((x) => x !== o.id) }, "correct")}
                />
                <span className="min-w-0 break-words">{o.label || "Empty option"}</span>
              </label>
            ))}
          </div>
        ) : field.type === "number" ? (
          <Input id={id} type="number" step="any" className="h-8" value={quiz.correct[0] ?? ""} onChange={(e) => set({ correct: e.target.value === "" ? [] : [e.target.value] }, "correct")} />
        ) : (
          <AnswerLines id={id} key={field.id} value={quiz.correct} onChange={(correct) => set({ correct }, "correct")} />
        )}
      </Row>
      <Row label="Points">
        <NumberInput label="Points" min={0} max={1000} value={quiz.points} onChange={(points) => set({ points: Math.max(0, points ?? 0) }, "points")} />
      </Row>
      <Row label="Feedback when right">
        <Textarea aria-label="Feedback when right" rows={1} maxLength={1000} value={quiz.feedbackCorrect ?? ""} onChange={(e) => set({ feedbackCorrect: e.target.value || undefined }, "right")} placeholder="Optional" />
      </Row>
      <Row label="Feedback when wrong">
        <Textarea aria-label="Feedback when wrong" rows={1} maxLength={1000} value={quiz.feedbackWrong ?? ""} onChange={(e) => set({ feedbackWrong: e.target.value || undefined }, "wrong")} placeholder="Optional" />
      </Row>
    </section>
  )
}

/** Keeps the text as typed (an empty last line while typing) and reports the filled lines. */
function AnswerLines({ id, value, onChange }: { id: string; value: string[]; onChange: (lines: string[]) => void }) {
  const [text, setText] = useState(value.join("\n"))
  return (
    <Textarea
      id={id}
      rows={2}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onChange(e.target.value.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20))
      }}
    />
  )
}

export function FieldInspector({ onClose }: { onClose?: () => void }) {
  const store = useBuilderStoreApi()
  const { form, readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  /** Questions whose points column was switched on here. */
  const [scored, setScored] = useState<ReadonlySet<string>>(new Set())
  const field = useBuilder((s) => (s.selectedId ? s.def.fields[s.selectedId] : undefined))
  const ids = { label: useId(), description: useId(), placeholder: useId(), currency: useId(), lead: useId(), files: useId(), stars: useId(), low: useId(), high: useId(), prefill: useId() }

  if (!field) {
    return <p className="p-6 text-center text-sm text-muted-foreground">Select a field on the canvas to edit its settings.</p>
  }

  const meta = FIELD_REGISTRY[field.type]
  const v = field.validation ?? {}
  const set = (patch: Partial<FormField>, key: string) =>
    store.getState().apply((d) => updateField(d, field.id, patch), { coalesceKey: `${field.id}.${key}`, touches: field.id })
  const setV = (patch: FieldValidation, key: string) => set({ validation: cleanValidation({ ...v, ...patch }) }, `validation.${key}`)
  const mappings = (Object.keys(LEAD_MAPPABLE) as LeadMapping[]).filter((m) => LEAD_MAPPABLE[m].includes(field.type))

  const tokens = textTokens(def, { before: field.id })
  const textIssue = pipingIssue(def, field, orderedFields(def).map((f) => f.id))
  const hasPoints = scored.has(field.id) || (field.options ?? []).some((o) => o.value !== undefined)

  const labelText = field.type === "heading" ? "Heading text" : field.type === "hidden" ? "Parameter name" : field.type === "consent" ? "Checkbox text" : "Question"

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <meta.icon className="size-4 text-muted-foreground" />
        <h2 className="flex-1 text-sm font-semibold">{meta.label}</h2>
        {onClose && (
          <Button variant="ghost" size="icon-xs" aria-label="Close settings" onClick={onClose}>
            <XIcon />
          </Button>
        )}
      </div>

      <fieldset disabled={readOnly} className="flex flex-col gap-5 p-4">
        {field.type !== "divider" && field.type !== "text_block" && (
          <Row
            label={labelText}
            htmlFor={ids.label}
            hint={field.type === "hidden" ? <>Filled from the link, e.g. <code>?{field.label || "utm_source"}=newsletter</code></> : undefined}
          >
            {field.type === "hidden" ? (
              <Input id={ids.label} className="h-8" value={field.label} maxLength={64} onChange={(e) => set({ label: e.target.value }, "label")} placeholder="utm_source" />
            ) : (
              <TokenTextarea id={ids.label} def={def} tokens={tokens} rows={2} value={field.label} maxLength={500} disabled={readOnly} onChange={(label) => set({ label }, "label")} placeholder="Type your question" />
            )}
          </Row>
        )}

        {field.type !== "divider" && field.type !== "hidden" && (
          <Row label={field.type === "text_block" ? "Text" : "Description"} htmlFor={ids.description}>
            <TokenTextarea
              def={def}
              tokens={tokens}
              disabled={readOnly}
              id={ids.description}
              rows={field.type === "text_block" ? 5 : 2}
              value={field.description ?? ""}
              maxLength={5000}
              onChange={(text) => set({ description: text || undefined }, "description")}
              placeholder={field.type === "text_block" ? "Write something for respondents" : "Optional help text"}
            />
          </Row>
        )}

        {textIssue && (
          <p role="status" className="-mt-3 text-sm text-amber-700 dark:text-amber-300">
            {textIssue}
          </p>
        )}

        {PLACEHOLDER_TYPES.has(field.type) && (
          <Row label="Placeholder" htmlFor={ids.placeholder}>
            <Input id={ids.placeholder} className="h-8" value={field.placeholder ?? ""} maxLength={200} onChange={(e) => set({ placeholder: e.target.value || undefined }, "placeholder")} />
          </Row>
        )}

        {meta.input && field.type !== "hidden" && (
          <ToggleRow label="Required" hint="Respondents must answer before continuing." checked={field.required ?? false} onChange={(required) => set({ required: required || undefined }, "required")} />
        )}

        {CHOICE_TYPES.has(field.type) && (
          <>
            <Separator />
            {field.type === "matrix" && (
              <Row label="Rows">
                <OptionsEditor noun="row" max={50} options={field.rows ?? []} disabled={readOnly} onChange={(rows, key) => set({ rows: rows.map(({ id, label }) => ({ id, label })) }, key ?? "rows")} />
              </Row>
            )}
            <Row label={field.type === "matrix" ? "Columns" : field.type === "product_list" ? "Products" : "Options"}>
              <OptionsEditor
                noun={OPTION_NOUN[field.type]}
                options={field.options ?? []}
                disabled={readOnly}
                valueLabel={field.type === "product_list" ? "Price" : hasPoints ? "Points" : undefined}
                imagesIn={field.type === "picture_choice" || field.type === "product_list" ? form.workspaceId : undefined}
                onChange={(options, key) => set({ options }, key ?? "options")}
              />
            </Row>
            {(field.type === "matrix" || field.type === "picture_choice") && (
              <ToggleRow
                label="Allow several answers"
                hint={field.type === "matrix" ? "More than one column per row." : undefined}
                checked={field.multiple ?? false}
                onChange={(multiple) => set({ multiple: multiple || undefined, ...(multiple || !field.quiz ? {} : { quiz: { ...field.quiz, correct: field.quiz.correct.slice(0, 1) } }) }, "multiple")}
              />
            )}
            {SCORABLE.has(field.type) && (
              <ToggleRow
                label="Points per option"
                hint="Add them up under Logic → Calculations."
                checked={hasPoints}
                onChange={(on) => {
                  setScored((s) => new Set(on ? [...s, field.id] : [...s].filter((x) => x !== field.id)))
                  if (!on) set({ options: field.options?.map(({ id, label, imageFileId }) => ({ id, label, ...(imageFileId ? { imageFileId } : {}) })) }, "points")
                }}
              />
            )}
          </>
        )}

        {(field.type === "multi_choice" || field.type === "multi_select" || (field.type === "picture_choice" && field.multiple)) && (
          <RangeRow label="Selections allowed" minLabel="Minimum selections" maxLabel="Maximum selections" min={v.minSelections} max={v.maxSelections} onMin={(n) => setV({ minSelections: n }, "minSelections")} onMax={(n) => setV({ maxSelections: n }, "maxSelections")} />
        )}

        {TEXT_TYPES.has(field.type) && field.type !== "email" && field.type !== "url" && field.type !== "phone" && (
          <RangeRow label="Answer length (characters)" minLabel="Minimum length" maxLabel="Maximum length" min={v.minLength} max={v.maxLength} onMin={(n) => setV({ minLength: n }, "minLength")} onMax={(n) => setV({ maxLength: n }, "maxLength")} />
        )}

        {(field.type === "number" || field.type === "currency") && (
          <RangeRow label="Allowed range" minLabel="Minimum value" maxLabel="Maximum value" min={v.min} max={v.max} onMin={(n) => setV({ min: n }, "min")} onMax={(n) => setV({ max: n }, "max")} />
        )}

        {(field.type === "currency" || field.type === "product_list") && (
          <Row label="Currency" htmlFor={ids.currency}>
            <Select value={field.currency ?? "USD"} onValueChange={(currency) => set({ currency }, "currency")} disabled={readOnly}>
              <SelectTrigger id={ids.currency} size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        )}

        {field.type === "rating" && (
          <Row label="Number of stars" htmlFor={ids.stars}>
            <Select value={String(v.max ?? 5)} onValueChange={(n) => setV({ max: Number(n) }, "max")} disabled={readOnly}>
              <SelectTrigger id={ids.stars} size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} stars
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        )}

        {field.type === "scale" && (
          <RangeRow label="Scale" minLabel="Lowest value" maxLabel="Highest value" min={v.min} max={v.max} onMin={(n) => setV({ min: n }, "min")} onMax={(n) => setV({ max: n }, "max")} />
        )}

        {(field.type === "scale" || field.type === "nps") && (
          <div className="grid grid-cols-2 gap-2">
            <Row label="Text at the low end" htmlFor={ids.low}>
              <Input id={ids.low} className="h-8" maxLength={100} value={field.minLabel ?? ""} onChange={(e) => set({ minLabel: e.target.value || undefined }, "minLabel")} />
            </Row>
            <Row label="Text at the high end" htmlFor={ids.high}>
              <Input id={ids.high} className="h-8" maxLength={100} value={field.maxLabel ?? ""} onChange={(e) => set({ maxLabel: e.target.value || undefined }, "maxLabel")} />
            </Row>
          </div>
        )}

        {def.quiz.enabled && GRADABLE_TYPES.has(field.type) && <QuizSettings key={field.id} field={field} disabled={readOnly} onChange={(quiz, key) => set({ quiz }, `quiz.${key}`)} />}

        {field.type === "appointment" && <AppointmentSettings key={field.id} value={field.appointment ?? newAppointment()} disabled={readOnly} onChange={(appointment, key) => set({ appointment }, `appointment.${key}`)} />}

        {field.type === "file_upload" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Row label="Max size (MB)">
                <NumberInput label="Maximum file size in MB" value={v.maxFileMB} min={1} max={1024} onChange={(n) => setV({ maxFileMB: n }, "maxFileMB")} />
              </Row>
              <Row label="Max files">
                <NumberInput label="Maximum number of files" value={v.maxFiles} min={1} max={20} onChange={(n) => setV({ maxFiles: n }, "maxFiles")} />
              </Row>
            </div>
            <Row label="Allowed file types" htmlFor={ids.files} hint="Comma separated, e.g. .pdf, image/*. Empty = any type.">
              <Input
                id={ids.files}
                className="h-8"
                defaultValue={v.allowedFileTypes?.join(", ") ?? ""}
                onBlur={(e) =>
                  setV({ allowedFileTypes: e.target.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 30) }, "allowedFileTypes")
                }
              />
            </Row>
          </>
        )}

        {PREFILLABLE_TYPES.has(field.type) && (
          <Row
            label="Name in the link"
            htmlFor={ids.prefill}
            hint={
              field.prefillKey && !LINK_NAME.test(field.prefillKey) ? (
                <span className="text-destructive">Start with a letter, then letters, numbers and _ only.</span>
              ) : (
                <>
                  Optional: a readable name, e.g. <code>?{field.prefillKey || "name"}=…</code>. Share → Prefilled link works without it.
                </>
              )
            }
          >
            <Input id={ids.prefill} className="h-8" maxLength={64} placeholder="Automatic" value={field.prefillKey ?? ""} onChange={(e) => set({ prefillKey: e.target.value.trim() || undefined }, "prefillKey")} />
          </Row>
        )}

        {meta.input && field.type !== "hidden" && (
          <>
            <Separator />
            <ToggleRow label="Sensitive data" hint="Encrypt answers at rest (IDs, phone numbers…)." checked={field.sensitive ?? false} onChange={(sensitive) => set({ sensitive: sensitive || undefined }, "sensitive")} />
          </>
        )}

        {mappings.length > 0 && (
          <Row label="Save to lead as" htmlFor={ids.lead} hint="Each submission becomes a lead with this value.">
            <Select value={field.leadMapping ?? "none"} onValueChange={(m) => set({ leadMapping: m === "none" ? undefined : (m as LeadMapping) }, "leadMapping")} disabled={readOnly}>
              <SelectTrigger id={ids.lead} size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Don&apos;t save</SelectItem>
                {mappings.map((m) => (
                  <SelectItem key={m} value={m}>
                    Lead {LEAD_LABEL[m].toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        )}

        {!readOnly && (
          <div className="flex gap-2 border-t pt-4">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => {
                let copy: string | null = null
                store.getState().apply((d) => {
                  const r = duplicateField(d, field.id)
                  copy = r?.newId ?? null
                  return r?.def ?? d
                })
                if (copy) store.getState().select(copy)
              }}
            >
              <CopyIcon data-icon="inline-start" /> Duplicate
            </Button>
            <Button variant="outline" size="sm" className="flex-1 text-destructive hover:text-destructive" onClick={() => store.getState().apply((d) => removeField(d, field.id), { select: null })}>
              <Trash2Icon data-icon="inline-start" /> Delete
            </Button>
          </div>
        )}
      </fieldset>
    </div>
  )
}
