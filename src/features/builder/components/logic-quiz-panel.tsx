"use client"

import { CircleAlertIcon, CircleCheckIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import type { FormDefinition } from "@/features/forms/types"
import { useBuilderContext } from "../context"
import { GRADABLE_TYPES, fieldTitle } from "../fields/registry"
import { orderedFields } from "../lib/definition"
import { useBuilder, useBuilderStoreApi } from "../store"

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  )
}

/** Turns the form into a quiz. Right answers and points are set on each question. */
export function QuizPanel({ onEditQuestion }: { onEditQuestion: (fieldId: string) => void }) {
  const store = useBuilderStoreApi()
  const { readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const { quiz } = def
  const set = (patch: Partial<FormDefinition["quiz"]>, part?: string) =>
    store.getState().apply((d) => ({ ...d, quiz: { ...d.quiz, ...patch } }), { coalesceKey: part && `quiz.${part}` })
  const gradable = orderedFields(def).filter((f) => GRADABLE_TYPES.has(f.type))
  const marked = gradable.filter((f) => f.quiz?.correct.length)
  const points = Math.round(marked.reduce((sum, f) => sum + f.quiz!.points, 0) * 100) / 100

  return (
    <div className="flex flex-col gap-5">
      <Toggle
        id="quiz-on"
        label="Quiz mode"
        hint="Mark answers and give each person a score."
        checked={quiz.enabled}
        onChange={(enabled) => set({ enabled })}
        disabled={readOnly}
      />
      {quiz.enabled && (
        <>
          <Toggle
            id="quiz-score"
            label="Show the score"
            hint="On the last screen, right after submitting."
            checked={quiz.showScore}
            onChange={(showScore) => set({ showScore })}
            disabled={readOnly}
          />
          <Toggle
            id="quiz-answers"
            label="Show the right answers"
            hint="Lists every question with the person's answer, the right answer and your feedback."
            checked={quiz.showAnswers}
            onChange={(showAnswers) => set({ showAnswers })}
            disabled={readOnly}
          />
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="quiz-pass">Score needed to pass (%)</Label>
              <p className="text-sm text-muted-foreground">Leave empty if there is no pass or fail.</p>
            </div>
            <Input
              id="quiz-pass"
              type="number"
              min={0}
              max={100}
              className="h-8 w-20"
              disabled={readOnly}
              value={quiz.passPercent ?? ""}
              onChange={(e) => set({ passPercent: e.target.value === "" ? undefined : Math.min(100, Math.max(0, Math.round(Number(e.target.value)))) }, "pass")}
            />
          </div>
          <div className="flex flex-col gap-1 border-t pt-4">
            <p className="text-sm font-medium">
              {marked.length} of {gradable.length} questions are marked · {points} {points === 1 ? "point" : "points"} in total
            </p>
            {gradable.length === 0 && <p className="text-sm text-muted-foreground">Add a choice, dropdown, picture, short text or number question first.</p>}
            <ul>
              {gradable.map((f) => {
                const ready = Boolean(f.quiz?.correct.length)
                return (
                  <li key={f.id} className="flex items-center gap-2 py-1 text-sm">
                    {ready ? (
                      <CircleCheckIcon className="size-4 shrink-0 text-emerald-600" aria-label="Marked" />
                    ) : (
                      <CircleAlertIcon className="size-4 shrink-0 text-muted-foreground" aria-label="No right answer yet" />
                    )}
                    <span className="min-w-0 flex-1 truncate">{fieldTitle(f, def)}</span>
                    {ready && (
                      <span className="text-muted-foreground tabular-nums">
                        {f.quiz!.points} {f.quiz!.points === 1 ? "point" : "points"}
                      </span>
                    )}
                    <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onEditQuestion(f.id)}>
                      {ready ? "Edit" : "Set the right answer"}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  )
}
