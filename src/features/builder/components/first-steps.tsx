"use client"

import { CheckIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { usesDefaultColors } from "@/features/themes/theme"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { dismiss, firstSteps, isDismissed, type StepId } from "../lib/first-steps"
import { useBuilder } from "../store"

/** Checklist for people building their first form. Goes away for good when finished or closed. */
export function FirstSteps({ shared, onOpen }: { shared: boolean; onOpen: (step: StepId) => void }) {
  const { form, readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  // Read once: closing the checklist, or finishing it in an earlier visit, hides it.
  const [hidden, setHidden] = useState(isDismissed)
  const theme = form.draftTheme ?? form.theme
  const designed = Boolean(theme.logoFileId) || theme.useBrandKit || theme.layout !== "classic" || !usesDefaultColors(theme)
  const steps = firstSteps(def, form, { designed, shared })
  const required = steps.filter((s) => !s.optional)
  const finished = required.every((s) => s.done)
  if (hidden || readOnly || finished) return null

  const next = steps.find((s) => !s.done && !s.optional)?.id
  return (
    <section aria-labelledby="first-steps" className="shrink-0 border-t p-3">
      <div className="mb-1 flex items-center justify-between pl-2.5">
        <h2 id="first-steps" className="text-xs font-medium text-muted-foreground">
          First steps · {steps.filter((s) => s.done).length} of {steps.length}
        </h2>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Hide first steps"
          onClick={() => {
            dismiss()
            setHidden(true)
          }}
        >
          <XIcon />
        </Button>
      </div>
      <ol>
        {steps.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={s.done || s.id === "questions"}
              onClick={() => onOpen(s.id)}
              className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1 text-left text-sm enabled:hover:bg-muted", s.done && "text-muted-foreground", s.id === next && "font-medium")}
            >
              <span className={cn("flex size-4 shrink-0 items-center justify-center rounded-full border", s.done && "border-transparent bg-primary text-primary-foreground")} aria-hidden>
                {s.done && <CheckIcon className="size-3" />}
              </span>
              <span className="flex-1">{s.label}</span>
              {s.done ? <span className="sr-only">Done</span> : s.optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
