"use client"

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Calculation, FormVariable } from "@/features/forms/types"
import { isNumericSource } from "@/features/logic/engine"
import { stepSentence } from "@/features/logic/sentence"
import { useBuilderContext } from "../context"
import { CURRENCIES, fieldTitle } from "../fields/registry"
import { addItem, moveItem, orderedFields, removeItem, removeVariable, updateItem } from "../lib/definition"
import { newId } from "../lib/ids"
import { useBuilder, useBuilderStoreApi } from "../store"
import { ConditionsEditor, Problems, variableTitle } from "./conditions-editor"

const MAX_VARIABLES = 20
const MAX_STEPS = 200
const OPS: Record<Calculation["op"], string> = { add: "add", subtract: "subtract", multiply: "multiply by", divide: "divide by", set: "set to" }
const FIXED = "number"

function StepCard({ step, variable, isFirst, isLast, problems }: { step: Calculation; variable: FormVariable; isFirst: boolean; isLast: boolean; problems?: string[] }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const touches = `logic:${step.id}`
  const save = (patch: Partial<Calculation>, part: string) =>
    store.getState().apply((d) => updateItem(d, "calculations", { ...step, ...patch }), { coalesceKey: `calc.${step.id}.${part}`, touches })
  const sources = [
    ...orderedFields(def)
      .filter(isNumericSource)
      .map((f) => ({ id: f.id, label: fieldTitle(f, def) })),
    ...def.variables.filter((v) => v.id !== variable.id).map((v) => ({ id: v.id, label: variableTitle(v.name) })),
  ]
  const source = step.fromFieldId ? def.fields[step.fromFieldId] : undefined

  return (
    <li className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-start gap-1">
        <p className="min-w-0 flex-1 text-sm font-medium break-words">{stepSentence(def, step)}</p>
        {!readOnly && (
          <>
            <Button variant="ghost" size="icon-xs" aria-label="Move step up" disabled={isFirst} onClick={() => store.getState().apply((d) => moveStep(d, step, -1))}>
              <ArrowUpIcon />
            </Button>
            <Button variant="ghost" size="icon-xs" aria-label="Move step down" disabled={isLast} onClick={() => store.getState().apply((d) => moveStep(d, step, 1))}>
              <ArrowDownIcon />
            </Button>
            <Button variant="ghost" size="icon-xs" aria-label="Delete step" onClick={() => store.getState().apply((d) => removeItem(d, "calculations", step.id), { touches })}>
              <Trash2Icon />
            </Button>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={step.op} onValueChange={(op) => save({ op: op as Calculation["op"] }, "op")} disabled={readOnly}>
          <SelectTrigger size="sm" className="w-32" aria-label="What to do">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(OPS).map(([op, label]) => (
              <SelectItem key={op} value={op}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={step.fromFieldId ?? FIXED}
          disabled={readOnly}
          onValueChange={(from) => save(from === FIXED ? { fromFieldId: undefined, value: step.value ?? 0 } : { fromFieldId: from, value: undefined }, "from")}
        >
          <SelectTrigger size="sm" className="w-56" aria-label="Which number">
            <SelectValue placeholder="Choose question" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={FIXED}>a fixed number</SelectItem>
            {sources.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                <span className="truncate">{f.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!step.fromFieldId && (
          <Input
            type="number"
            step="any"
            aria-label="Number"
            className="h-8 w-28"
            disabled={readOnly}
            value={step.value ?? ""}
            onChange={(e) => save({ value: e.target.value === "" ? undefined : Number(e.target.value) }, "value")}
          />
        )}
      </div>
      {source?.options && (
        <p className="text-xs text-muted-foreground">
          Uses the {source.type === "product_list" ? "price" : "points"} of the chosen options. Set them in the question&apos;s settings.
        </p>
      )}
      <ConditionsEditor def={def} item={step} optional disabled={readOnly} onChange={(next, part) => save(next, part)} />
      <Problems list={problems} />
    </li>
  )
}

/** Steps are shown per calculation, so "up" means above the previous step of the same one. */
function moveStep(def: Parameters<typeof moveItem>[0], step: Calculation, direction: -1 | 1) {
  const siblings = def.calculations.filter((c) => c.variableId === step.variableId)
  const other = siblings[siblings.findIndex((c) => c.id === step.id) + direction]
  if (!other) return def
  return { ...def, calculations: def.calculations.map((c) => (c.id === step.id ? other : c.id === other.id ? step : c)) }
}

function VariableCard({ variable, problems }: { variable: FormVariable; problems: Record<string, string[]> }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const steps = def.calculations.filter((c) => c.variableId === variable.id)
  const save = (patch: Partial<FormVariable>, part: string) =>
    store.getState().apply((d) => updateItem(d, "variables", { ...variable, ...patch }), { coalesceKey: `var.${variable.id}.${part}`, touches: `logic:${variable.id}` })

  return (
    <Card className="gap-4 p-4" role="group" aria-label={variableTitle(variable.name)}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <Label htmlFor={`v-${variable.id}`} className="text-xs text-muted-foreground">
            Name
          </Label>
          <Input
            id={`v-${variable.id}`}
            className="h-8"
            maxLength={60}
            disabled={readOnly}
            value={variable.name}
            placeholder="Total price"
            onChange={(e) => save({ name: e.target.value }, "name")}
          />
        </div>
        <div className="flex w-24 flex-col gap-1.5">
          <Label htmlFor={`vi-${variable.id}`} className="text-xs text-muted-foreground">
            Starts at
          </Label>
          <Input
            id={`vi-${variable.id}`}
            type="number"
            step="any"
            className="h-8"
            disabled={readOnly}
            value={variable.initial}
            onChange={(e) => save({ initial: Number(e.target.value) || 0 }, "initial")}
          />
        </div>
        <div className="flex w-32 flex-col gap-1.5">
          <Label htmlFor={`vc-${variable.id}`} className="text-xs text-muted-foreground">
            Shown as
          </Label>
          <Select value={variable.currency ?? "none"} onValueChange={(c) => save({ currency: c === "none" ? undefined : c }, "currency")} disabled={readOnly}>
            <SelectTrigger id={`vc-${variable.id}`} size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Number</SelectItem>
              {CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!readOnly && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${variableTitle(variable.name)}`}
            onClick={() => store.getState().apply((d) => removeVariable(d, variable.id), { touches: `logic:${variable.id}` })}
          >
            <Trash2Icon />
          </Button>
        )}
      </div>
      <Problems list={problems[variable.id]} />
      {steps.length > 0 && (
        <ol className="flex flex-col gap-2">
          {steps.map((s, i) => (
            <StepCard key={s.id} step={s} variable={variable} isFirst={i === 0} isLast={i === steps.length - 1} problems={problems[s.id]} />
          ))}
        </ol>
      )}
      {!readOnly && def.calculations.length < MAX_STEPS && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => store.getState().apply((d) => addItem(d, "calculations", { id: newId(), variableId: variable.id, op: "add", value: 1, match: "all", conditions: [] }))}
        >
          <PlusIcon data-icon="inline-start" /> Add step
        </Button>
      )}
    </Card>
  )
}

/** Running totals (scores, prices) built from answers. */
export function CalculationsPanel({ problems }: { problems: Record<string, string[]> }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const variables = useBuilder((s) => s.def.variables)

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Add up scores or prices while people answer. Steps run from top to bottom. You can show the result in any text, check it in rules and endings, and see it in your responses.
      </p>
      {variables.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No calculations yet.</p>}
      {variables.map((v) => (
        <VariableCard key={v.id} variable={v} problems={problems} />
      ))}
      {!readOnly && variables.length < MAX_VARIABLES && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => store.getState().apply((d) => addItem(d, "variables", { id: newId(), name: variables.length ? `Total ${variables.length + 1}` : "Total", initial: 0 }))}
        >
          <PlusIcon data-icon="inline-start" /> Add calculation
        </Button>
      )}
    </div>
  )
}
