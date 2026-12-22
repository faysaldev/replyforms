"use client"

import { PlusIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { FormDefinition, FormField, LogicCondition } from "@/features/forms/types"
import { OPS_BY_TYPE, SCORE_IDS, VALUELESS_OPS, opLabel } from "@/features/logic/engine"
import { FIELD_REGISTRY, fieldTitle } from "../fields/registry"
import { orderedFields } from "../lib/definition"

export interface Conditional {
  match: "all" | "any"
  conditions: LogicCondition[]
}

/** Questions that collect an answer, in form order. */
export const questionsOf = (def: FormDefinition) => orderedFields(def).filter((f) => FIELD_REGISTRY[f.type].input)
export const variableTitle = (name: string) => name.trim() || "Untitled calculation"
const NUMBERS = new Set<string>(["number", "currency", "rating", "scale", "nps", "variable"])
const defaultOp = (type: string) => (OPS_BY_TYPE[type] ?? ["is_not_empty"])[0]!

export const newCondition = (field: FormField): LogicCondition => ({ fieldId: field.id, op: defaultOp(field.type) })

function ValueInput({
  type,
  field,
  condition,
  onChange,
  disabled,
}: {
  type: string
  field?: FormField
  condition: LogicCondition
  onChange: (v: LogicCondition["value"]) => void
  disabled?: boolean
}) {
  if (VALUELESS_OPS.has(condition.op)) return null
  if (field?.options?.length) {
    return (
      <Select value={typeof condition.value === "string" ? condition.value : ""} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger size="sm" className="w-40" aria-label="Value">
          <SelectValue placeholder="Choose option" />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.label || "Empty option"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }
  const numeric = NUMBERS.has(type)
  return (
    <Input
      type={numeric ? "number" : type === "date" || type === "time" ? type : "text"}
      aria-label="Value"
      disabled={disabled}
      className="h-8 w-40"
      value={condition.value === undefined ? "" : String(condition.value)}
      onChange={(e) => onChange(numeric ? (e.target.value === "" ? undefined : Number(e.target.value)) : e.target.value)}
    />
  )
}

/** "If all of these are true": used by rules, calculation steps and endings. */
export function ConditionsEditor<T extends Conditional>({
  def,
  item,
  onChange,
  disabled,
  optional = false,
  allowScore = false,
  actions,
}: {
  def: FormDefinition
  item: T
  /** `part` names the input being edited, so typing becomes one undo step. */
  onChange: (next: Conditional, part: string) => void
  disabled?: boolean
  /** The last condition can be removed: no conditions = always. */
  optional?: boolean
  /** Endings can check the quiz score; it isn't known earlier. */
  allowScore?: boolean
  actions?: React.ReactNode
}) {
  const questions = questionsOf(def)
  const scores =
    allowScore && def.quiz.enabled
      ? [
          { id: SCORE_IDS.score, name: "Quiz score" },
          { id: SCORE_IDS.percent, name: "Quiz score in %" },
        ]
      : []
  const values = [...def.variables.map((v) => ({ id: v.id, name: variableTitle(v.name) })), ...scores]
  const typeOf = (id: string) => def.fields[id]?.type ?? (values.some((v) => v.id === id) ? "variable" : null)
  const { match, conditions } = item
  const setAll = (next: LogicCondition[], part = "conditions") => onChange({ match, conditions: next }, part)
  const set = (i: number, patch: Partial<LogicCondition>) =>
    setAll(
      conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)),
      `c${i}`,
    )
  const add = () => setAll([...conditions, questions[0] ? newCondition(questions[0]) : { fieldId: values[0]!.id, op: "gte" }])
  const canAdd = !disabled && (questions.length > 0 || values.length > 0)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm">
        {conditions.length === 0 ? (
          <span className="text-muted-foreground">Always</span>
        ) : (
          <>
            <span className="font-medium">If</span>
            <Select value={match} onValueChange={(m) => onChange({ match: m as Conditional["match"], conditions }, "match")} disabled={disabled}>
              <SelectTrigger size="sm" className="w-20" aria-label="Match">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">all</SelectItem>
                <SelectItem value="any">any</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">of these are true</span>
          </>
        )}
        {actions && <div className="ml-auto flex items-center">{actions}</div>}
      </div>

      {conditions.length > 0 && (
        <ul className="flex flex-col gap-2">
          {conditions.map((c, i) => {
            const type = typeOf(c.fieldId)
            return (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <Select value={type ? c.fieldId : ""} disabled={disabled} onValueChange={(fieldId) => set(i, { fieldId, op: defaultOp(typeOf(fieldId)!), value: undefined })}>
                  <SelectTrigger size="sm" className="w-52" aria-label="Question">
                    <SelectValue placeholder="Choose question" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {values.length > 0 && <SelectLabel>Questions</SelectLabel>}
                      {questions.map((q) => (
                        <SelectItem key={q.id} value={q.id}>
                          <span className="truncate">{fieldTitle(q, def)}</span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    {values.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Scores and prices</SelectLabel>
                        {values.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            <span className="truncate">{v.name}</span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                  </SelectContent>
                </Select>
                {type && (
                  <>
                    <Select
                      value={c.op}
                      onValueChange={(op) => set(i, { op: op as LogicCondition["op"], value: VALUELESS_OPS.has(op as LogicCondition["op"]) ? undefined : c.value })}
                      disabled={disabled}
                    >
                      <SelectTrigger size="sm" className="w-40" aria-label="Operator">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(OPS_BY_TYPE[type] ?? []).map((op) => (
                          <SelectItem key={op} value={op}>
                            {opLabel(op, type)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <ValueInput type={type} field={def.fields[c.fieldId]} condition={c} onChange={(value) => set(i, { value })} disabled={disabled} />
                  </>
                )}
                {!disabled && (optional || conditions.length > 1) && (
                  <Button variant="ghost" size="icon-xs" aria-label="Remove condition" onClick={() => setAll(conditions.filter((_, j) => j !== i))}>
                    <XIcon />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {canAdd && (
        <Button variant="ghost" size="sm" className="self-start" onClick={add}>
          <PlusIcon data-icon="inline-start" /> Add condition
        </Button>
      )}
    </div>
  )
}

export function Problems({ list }: { list?: string[] }) {
  if (!list?.length) return null
  return (
    <ul className="text-sm text-amber-700 dark:text-amber-300" role="status">
      {list.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  )
}
