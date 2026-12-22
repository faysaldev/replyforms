"use client"

import { PlusIcon, Trash2Icon, WorkflowIcon, XIcon } from "lucide-react"
import { useMemo } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { FormDefinition, FormField, LogicCondition, LogicRule } from "@/features/forms/types"
import { OPS_BY_TYPE, VALUELESS_OPS, opLabel } from "@/features/logic/engine"
import { ruleSentence } from "@/features/logic/sentence"
import { logicIssues } from "@/features/logic/validate"
import { useBuilderContext } from "../context"
import { fieldTitle } from "../fields/registry"
import { addRule, removeRule, updateRule } from "../lib/definition"
import { newId } from "../lib/ids"
import { useBuilder, useBuilderStoreApi } from "../store"

const LAYOUT = new Set(["heading", "text_block", "divider"])
const questionsOf = (def: FormDefinition) => def.pages.flatMap((p) => p.fieldIds.map((id) => def.fields[id]!)).filter((f) => f && !LAYOUT.has(f.type))
const allBlocksOf = (def: FormDefinition) => def.pages.flatMap((p) => p.fieldIds.map((id) => def.fields[id]!)).filter(Boolean)
const pageLabel = (def: FormDefinition, id: string) => {
  const i = def.pages.findIndex((p) => p.id === id)
  return def.pages[i]?.title || `Page ${i + 1}`
}

function ValueInput({ field, condition, onChange, disabled }: { field: FormField; condition: LogicCondition; onChange: (v: LogicCondition["value"]) => void; disabled?: boolean }) {
  if (VALUELESS_OPS.has(condition.op)) return null
  if (field.options?.length) {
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
  const numeric = ["number", "currency", "rating", "scale"].includes(field.type)
  const type = numeric ? "number" : field.type === "date" ? "date" : field.type === "time" ? "time" : "text"
  return (
    <Input
      type={type}
      aria-label="Value"
      disabled={disabled}
      className="h-8 w-40"
      value={condition.value === undefined ? "" : String(condition.value)}
      onChange={(e) => onChange(numeric ? (e.target.value === "" ? undefined : Number(e.target.value)) : e.target.value)}
    />
  )
}

function RuleCard({ rule, index, problems }: { rule: LogicRule; index: number; problems?: string[] }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const questions = questionsOf(def)
  const blocks = allBlocksOf(def)

  const save = (next: LogicRule, part: string) =>
    store.getState().apply((d) => updateRule(d, next), { coalesceKey: `rule.${rule.id}.${part}`, touches: `logic:${rule.id}` })
  const setCondition = (i: number, patch: Partial<LogicCondition>) =>
    save({ ...rule, conditions: rule.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) }, `c${i}`)

  return (
    <Card className="gap-3 p-4" role="group" aria-label={`Rule ${index + 1}`}>
      <p className="text-sm font-medium break-words">{ruleSentence(def, rule)}</p>
      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium">If</span>
        <Select value={rule.match} onValueChange={(match) => save({ ...rule, match: match as LogicRule["match"] }, "match")} disabled={readOnly}>
          <SelectTrigger size="sm" className="w-20" aria-label="Match">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">all</SelectItem>
            <SelectItem value="any">any</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-muted-foreground">of these are true</span>
        {!readOnly && (
          <Button variant="ghost" size="icon-xs" className="ml-auto" aria-label={`Delete rule ${index + 1}`} onClick={() => store.getState().apply((d) => removeRule(d, rule.id), { touches: `logic:${rule.id}` })}>
            <Trash2Icon />
          </Button>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        {rule.conditions.map((c, i) => {
          const field = def.fields[c.fieldId]
          const ops = field ? (OPS_BY_TYPE[field.type] ?? []) : []
          return (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <Select
                value={field ? c.fieldId : ""}
                disabled={readOnly}
                onValueChange={(fieldId) => {
                  const f = def.fields[fieldId]!
                  setCondition(i, { fieldId, op: (OPS_BY_TYPE[f.type] ?? ["is_not_empty"])[0], value: undefined })
                }}
              >
                <SelectTrigger size="sm" className="w-52" aria-label="Question">
                  <SelectValue placeholder="Choose question" />
                </SelectTrigger>
                <SelectContent>
                  {questions.map((q) => (
                    <SelectItem key={q.id} value={q.id}>
                      <span className="truncate">{fieldTitle(q)}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {field && (
                <Select value={c.op} onValueChange={(op) => setCondition(i, { op: op as LogicCondition["op"], value: VALUELESS_OPS.has(op as LogicCondition["op"]) ? undefined : c.value })} disabled={readOnly}>
                  <SelectTrigger size="sm" className="w-40" aria-label="Operator">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ops.map((op) => (
                      <SelectItem key={op} value={op}>
                        {opLabel(op, field.type)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {field && <ValueInput field={field} condition={c} onChange={(value) => setCondition(i, { value })} disabled={readOnly} />}
              {!readOnly && rule.conditions.length > 1 && (
                <Button variant="ghost" size="icon-xs" aria-label="Remove condition" onClick={() => save({ ...rule, conditions: rule.conditions.filter((_, j) => j !== i) }, "conditions")}>
                  <XIcon />
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {!readOnly && questions[0] && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => save({ ...rule, conditions: [...rule.conditions, { fieldId: questions[0]!.id, op: (OPS_BY_TYPE[questions[0]!.type] ?? ["is_not_empty"])[0]! }] }, "conditions")}
        >
          <PlusIcon data-icon="inline-start" /> Add condition
        </Button>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
        <span className="font-medium">Then</span>
        <Select
          value={rule.action}
          disabled={readOnly}
          onValueChange={(action) =>
            save(
              action === "jump"
                ? { ...rule, action: "jump", targetFieldId: undefined, fromPageId: rule.fromPageId ?? def.pages[0]?.id, targetPageId: rule.targetPageId ?? "end" }
                : { ...rule, action: action as LogicRule["action"], fromPageId: undefined, targetPageId: undefined },
              "action",
            )
          }
        >
          <SelectTrigger size="sm" className="w-36" aria-label="Action">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="show">show</SelectItem>
            <SelectItem value="hide">hide</SelectItem>
            <SelectItem value="require">require</SelectItem>
            {def.pages.length > 1 && <SelectItem value="jump">jump to page</SelectItem>}
          </SelectContent>
        </Select>
        {rule.action === "jump" ? (
          <>
            <span className="text-muted-foreground">after</span>
            <Select value={rule.fromPageId ?? ""} onValueChange={(fromPageId) => save({ ...rule, fromPageId }, "from")} disabled={readOnly}>
              <SelectTrigger size="sm" className="w-32" aria-label="From page">
                <SelectValue placeholder="Page" />
              </SelectTrigger>
              <SelectContent>
                {def.pages.slice(0, -1).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {pageLabel(def, p.id)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">go to</span>
            <Select value={rule.targetPageId ?? ""} onValueChange={(targetPageId) => save({ ...rule, targetPageId }, "to")} disabled={readOnly}>
              <SelectTrigger size="sm" className="w-36" aria-label="Target page">
                <SelectValue placeholder="Page" />
              </SelectTrigger>
              <SelectContent>
                {def.pages.slice(def.pages.findIndex((p) => p.id === rule.fromPageId) + 1).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {pageLabel(def, p.id)}
                  </SelectItem>
                ))}
                <SelectItem value="end">End of form (submit)</SelectItem>
              </SelectContent>
            </Select>
          </>
        ) : (
          <Select value={rule.targetFieldId ?? ""} onValueChange={(targetFieldId) => save({ ...rule, targetFieldId }, "target")} disabled={readOnly}>
            <SelectTrigger size="sm" className="w-56" aria-label="Target question">
              <SelectValue placeholder="Choose question" />
            </SelectTrigger>
            <SelectContent>
              {(rule.action === "require" ? questions : blocks).map((q) => (
                <SelectItem key={q.id} value={q.id}>
                  <span className="truncate">{fieldTitle(q)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {problems && (
        <ul className="text-sm text-amber-700 dark:text-amber-300" role="status">
          {problems.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Form-level logic editor: show / hide / require questions and jump between pages. */
export function LogicDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const rules = def.logic ?? []
  const questions = questionsOf(def)
  const problems = useMemo(() => logicIssues(def), [def])

  const add = () => {
    const first = questions[0]
    if (!first) return
    const later = allBlocksOf(def).find((f) => f.id !== first.id)
    const rule: LogicRule = {
      id: newId(),
      match: "all",
      action: "show",
      conditions: [{ fieldId: first.id, op: (OPS_BY_TYPE[first.type] ?? ["is_not_empty"])[0]! }],
      targetFieldId: later?.id,
    }
    store.getState().apply((d) => addRule(d, rule))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WorkflowIcon className="size-5" /> Conditional logic
          </DialogTitle>
          <DialogDescription>
            Show, hide or require questions based on earlier answers, or skip pages. Rules apply in the preview and on the live form; questions that end up hidden are never required.
          </DialogDescription>
        </DialogHeader>
        {questions.length < 2 ? (
          <Alert>
            <AlertDescription>Add at least two questions to use logic.</AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-col gap-3">
            {rules.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No rules yet.</p>}
            {rules.map((rule, i) => (
              <RuleCard key={rule.id} rule={rule} index={i} problems={problems[rule.id]} />
            ))}
            {!readOnly && (
              <Button variant="outline" className="self-start" onClick={add}>
                <PlusIcon data-icon="inline-start" /> Add rule
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
