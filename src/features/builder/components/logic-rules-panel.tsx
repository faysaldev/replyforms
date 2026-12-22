"use client"

import { PlusIcon, Trash2Icon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { FormDefinition, LogicRule } from "@/features/forms/types"
import { ruleSentence } from "@/features/logic/sentence"
import { useBuilderContext } from "../context"
import { fieldTitle } from "../fields/registry"
import { addItem, orderedFields, removeItem, updateItem } from "../lib/definition"
import { newId } from "../lib/ids"
import { useBuilder, useBuilderStoreApi } from "../store"
import { ConditionsEditor, Problems, newCondition, questionsOf } from "./conditions-editor"

const pageLabel = (def: FormDefinition, id: string) => {
  const i = def.pages.findIndex((p) => p.id === id)
  return def.pages[i]?.title || `Page ${i + 1}`
}

function RuleCard({ rule, index, problems }: { rule: LogicRule; index: number; problems?: string[] }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const questions = questionsOf(def)
  const blocks = orderedFields(def)

  const save = (next: LogicRule, part: string) =>
    store.getState().apply((d) => updateItem(d, "logic", next), { coalesceKey: `rule.${rule.id}.${part}`, touches: `logic:${rule.id}` })

  return (
    <Card className="gap-3 p-4" role="group" aria-label={`Rule ${index + 1}`}>
      <p className="text-sm font-medium break-words">{ruleSentence(def, rule)}</p>
      <ConditionsEditor
        def={def}
        item={rule}
        disabled={readOnly}
        onChange={(next, part) => save({ ...rule, ...next }, part)}
        actions={
          !readOnly && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Delete rule ${index + 1}`}
              onClick={() => store.getState().apply((d) => removeItem(d, "logic", rule.id), { touches: `logic:${rule.id}` })}
            >
              <Trash2Icon />
            </Button>
          )
        }
      />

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
                  <span className="truncate">{fieldTitle(q, def)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <Problems list={problems} />
    </Card>
  )
}

/** Show / hide / require questions and jump between pages. */
export function RulesPanel({ problems }: { problems: Record<string, string[]> }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const questions = questionsOf(def)
  const first = questions[0]

  if (!first || questions.length < 2) {
    return (
      <Alert>
        <AlertDescription>Add at least two questions to use rules.</AlertDescription>
      </Alert>
    )
  }
  const add = () => {
    const later = orderedFields(def).find((f) => f.id !== first.id)
    store.getState().apply((d) => addItem(d, "logic", { id: newId(), match: "all", action: "show", conditions: [newCondition(first)], targetFieldId: later?.id }))
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Show, hide or require questions based on earlier answers, or skip pages. Questions that end up hidden are never required.</p>
      {def.logic.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No rules yet.</p>}
      {def.logic.map((rule, i) => (
        <RuleCard key={rule.id} rule={rule} index={i} problems={problems[rule.id]} />
      ))}
      {!readOnly && (
        <Button variant="outline" className="self-start" onClick={add}>
          <PlusIcon data-icon="inline-start" /> Add rule
        </Button>
      )}
    </div>
  )
}
