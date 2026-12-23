"use client"

import { CornerDownRightIcon, PlusIcon, Trash2Icon } from "lucide-react"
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
          <SelectTrigger size="sm" className="w-40" aria-label="Action">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="show">show</SelectItem>
            <SelectItem value="hide">hide</SelectItem>
            <SelectItem value="require">require</SelectItem>
            <SelectItem value="jump" disabled={def.pages.length < 2 && rule.action !== "jump"}>
              skip to a page{def.pages.length < 2 && " (needs 2 pages)"}
            </SelectItem>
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
              <SelectTrigger size="sm" className="w-48" aria-label="Target page">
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

  const pages = def.pages.length
  if (!first || (questions.length < 2 && pages < 2)) {
    return (
      <Alert>
        <AlertDescription>Add at least two questions, or a second page, to use rules.</AlertDescription>
      </Alert>
    )
  }
  const add = () => {
    const later = orderedFields(def).find((f) => f.id !== first.id)
    store.getState().apply((d) => addItem(d, "logic", { id: newId(), match: "all", action: "show", conditions: [newCondition(first)], targetFieldId: later?.id }))
  }
  /** "If the first question of page 1 …, then after page 1 go to the end": the pages are chosen next. */
  const addSkip = () => {
    const from = def.pages.slice(0, -1).find((p) => p.fieldIds.some((id) => questions.some((q) => q.id === id))) ?? def.pages[0]!
    const asked = questions.find((q) => from.fieldIds.includes(q.id)) ?? first
    store.getState().apply((d) => addItem(d, "logic", { id: newId(), match: "all", action: "jump", conditions: [newCondition(asked)], fromPageId: from.id, targetPageId: "end" }))
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Show, hide or require questions based on earlier answers, or skip to another page. Questions that end up hidden are never required.
      </p>
      {def.logic.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No rules yet.</p>}
      {def.logic.map((rule, i) => (
        <RuleCard key={rule.id} rule={rule} index={i} problems={problems[rule.id]} />
      ))}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={questions.length < 2} onClick={add}>
            <PlusIcon data-icon="inline-start" /> Add rule
          </Button>
          <Button variant="outline" disabled={pages < 2} aria-describedby={pages < 2 ? "skip-needs-pages" : undefined} onClick={addSkip}>
            <CornerDownRightIcon data-icon="inline-start" /> Skip to a page
          </Button>
          {pages < 2 && (
            <p id="skip-needs-pages" className="text-xs text-muted-foreground">
              Add a second page to the form to skip pages.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
