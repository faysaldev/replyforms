"use client"

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { FormEnding } from "@/features/forms/types"
import { useBuilderContext } from "../context"
import { addItem, moveItem, removeItem, updateItem } from "../lib/definition"
import { newId } from "../lib/ids"
import { useBuilder, useBuilderStoreApi } from "../store"
import { ConditionsEditor, Problems, newCondition, questionsOf } from "./conditions-editor"
import { TokenTextarea, textTokens } from "./token-input"

const MAX_ENDINGS = 30

function EndingCard({ ending, index, count, problems }: { ending: FormEnding; index: number; count: number; problems?: string[] }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const tokens = textTokens(def, { atEnd: true })
  const touches = `logic:${ending.id}`
  const save = (patch: Partial<FormEnding>, part: string) =>
    store.getState().apply((d) => updateItem(d, "endings", { ...ending, ...patch }), { coalesceKey: `ending.${ending.id}.${part}`, touches })
  const id = (part: string) => `e-${ending.id}-${part}`

  return (
    <Card className="gap-3 p-4" role="group" aria-label={`Ending ${index + 1}`}>
      <ConditionsEditor
        def={def}
        item={ending}
        optional
        allowScore
        disabled={readOnly}
        onChange={(next, part) => save(next, part)}
        actions={
          !readOnly && (
            <>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Move ending ${index + 1} up`}
                disabled={index === 0}
                onClick={() => store.getState().apply((d) => moveItem(d, "endings", ending.id, -1))}
              >
                <ArrowUpIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Move ending ${index + 1} down`}
                disabled={index === count - 1}
                onClick={() => store.getState().apply((d) => moveItem(d, "endings", ending.id, 1))}
              >
                <ArrowDownIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Delete ending ${index + 1}`}
                onClick={() => store.getState().apply((d) => removeItem(d, "endings", ending.id), { touches })}
              >
                <Trash2Icon />
              </Button>
            </>
          )
        }
      />
      <div className="flex flex-col gap-3 border-t pt-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("title")}>Then show this title</Label>
          <TokenTextarea
            id={id("title")}
            def={def}
            tokens={tokens}
            rows={1}
            maxLength={200}
            disabled={readOnly}
            value={ending.title}
            onChange={(title) => save({ title }, "title")}
            placeholder="You passed!"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("message")}>Message</Label>
          <TokenTextarea
            id={id("message")}
            def={def}
            tokens={tokens}
            rows={2}
            maxLength={2000}
            disabled={readOnly}
            value={ending.message ?? ""}
            onChange={(message) => save({ message: message || undefined }, "message")}
            placeholder="Optional"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("url")}>Or go to this link instead</Label>
          <Input
            id={id("url")}
            type="url"
            maxLength={2000}
            disabled={readOnly}
            value={ending.redirectUrl ?? ""}
            onChange={(e) => save({ redirectUrl: e.target.value.trim() || undefined }, "url")}
            placeholder="https://example.com/thanks"
          />
        </div>
      </div>
      <Problems list={problems} />
    </Card>
  )
}

/** Different last screens (or redirects) by answer, price or quiz score. */
export function EndingsPanel({ problems }: { problems: Record<string, string[]> }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const first = questionsOf(def)[0]
  const { endings } = def

  const add = () => {
    const conditions: FormEnding["conditions"] = def.quiz.enabled ? [{ fieldId: "quiz_percent", op: "gte", value: 50 }] : first ? [newCondition(first)] : []
    store.getState().apply((d) => addItem(d, "endings", { id: newId(), title: "Thank you!", match: "all", conditions }))
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">The first ending whose conditions are true is shown. If none match, people see the thank-you screen from Form settings.</p>
      {endings.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Everyone sees the same thank-you screen.</p>}
      {endings.map((e, i) => (
        <EndingCard key={e.id} ending={e} index={i} count={endings.length} problems={problems[e.id]} />
      ))}
      {!readOnly && endings.length < MAX_ENDINGS && (
        <Button variant="outline" className="self-start" onClick={add}>
          <PlusIcon data-icon="inline-start" /> Add ending
        </Button>
      )}
    </div>
  )
}
