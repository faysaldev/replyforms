"use client"

import { CopyIcon, Trash2Icon, XIcon } from "lucide-react"
import { useId, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { FieldValidation, FormField, LeadMapping } from "@/features/forms/types"
import { useBuilderContext } from "../context"
import { CHOICE_TYPES, FIELD_REGISTRY, LEAD_MAPPABLE, PLACEHOLDER_TYPES, TEXT_TYPES } from "../fields/registry"
import { duplicateField, removeField, updateField } from "../lib/definition"
import { useBuilder, useBuilderStoreApi } from "../store"
import { OptionsEditor } from "./options-editor"

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "BDT", "CAD", "AUD", "JPY", "AED", "SGD"]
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

export function FieldInspector({ onClose }: { onClose?: () => void }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const field = useBuilder((s) => (s.selectedId ? s.def.fields[s.selectedId] : undefined))
  const ids = { label: useId(), description: useId(), placeholder: useId(), currency: useId(), lead: useId(), files: useId(), stars: useId() }

  if (!field) {
    return <p className="p-6 text-center text-sm text-muted-foreground">Select a field on the canvas to edit its settings.</p>
  }

  const meta = FIELD_REGISTRY[field.type]
  const v = field.validation ?? {}
  const set = (patch: Partial<FormField>, key: string) =>
    store.getState().apply((d) => updateField(d, field.id, patch), { coalesceKey: `${field.id}.${key}`, touches: field.id })
  const setV = (patch: FieldValidation, key: string) => set({ validation: cleanValidation({ ...v, ...patch }) }, `validation.${key}`)
  const mappings = (Object.keys(LEAD_MAPPABLE) as LeadMapping[]).filter((m) => LEAD_MAPPABLE[m].includes(field.type))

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
            <Textarea id={ids.label} rows={2} value={field.label} maxLength={500} onChange={(e) => set({ label: e.target.value }, "label")} placeholder={field.type === "hidden" ? "utm_source" : "Type your question"} />
          </Row>
        )}

        {field.type !== "divider" && field.type !== "hidden" && (
          <Row label={field.type === "text_block" ? "Text" : "Description"} htmlFor={ids.description}>
            <Textarea
              id={ids.description}
              rows={field.type === "text_block" ? 5 : 2}
              value={field.description ?? ""}
              maxLength={5000}
              onChange={(e) => set({ description: e.target.value || undefined }, "description")}
              placeholder={field.type === "text_block" ? "Write something for respondents" : "Optional help text"}
            />
          </Row>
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
            <Row label="Options">
              <OptionsEditor options={field.options ?? []} disabled={readOnly} onChange={(options, key) => set({ options }, key ?? "options")} />
            </Row>
          </>
        )}

        {(field.type === "multi_choice" || field.type === "multi_select") && (
          <RangeRow label="Selections allowed" minLabel="Minimum selections" maxLabel="Maximum selections" min={v.minSelections} max={v.maxSelections} onMin={(n) => setV({ minSelections: n }, "minSelections")} onMax={(n) => setV({ maxSelections: n }, "maxSelections")} />
        )}

        {TEXT_TYPES.has(field.type) && field.type !== "email" && field.type !== "url" && field.type !== "phone" && (
          <RangeRow label="Answer length (characters)" minLabel="Minimum length" maxLabel="Maximum length" min={v.minLength} max={v.maxLength} onMin={(n) => setV({ minLength: n }, "minLength")} onMax={(n) => setV({ maxLength: n }, "maxLength")} />
        )}

        {(field.type === "number" || field.type === "currency") && (
          <RangeRow label="Allowed range" minLabel="Minimum value" maxLabel="Maximum value" min={v.min} max={v.max} onMin={(n) => setV({ min: n }, "min")} onMax={(n) => setV({ max: n }, "max")} />
        )}

        {field.type === "currency" && (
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
