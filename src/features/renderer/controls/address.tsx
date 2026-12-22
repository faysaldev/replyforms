"use client"

import { Input } from "@/components/ui/input"
import { useI18n, type Messages } from "@/features/i18n/context"
import { cn } from "@/lib/utils"
import type { ControlProps } from "./types"

/** Standard autofill names, so browsers offer the respondent's saved address. */
const PARTS: { key: string; text: keyof Messages; autoComplete: string; half?: boolean }[] = [
  { key: "line1", text: "line1", autoComplete: "address-line1" },
  { key: "line2", text: "line2", autoComplete: "address-line2" },
  { key: "city", text: "city", autoComplete: "address-level2", half: true },
  { key: "region", text: "region", autoComplete: "address-level1", half: true },
  { key: "postalCode", text: "postalCode", autoComplete: "postal-code", half: true },
  { key: "country", text: "country", autoComplete: "country-name", half: true },
]
const MAIN = new Set(["line1", "city", "country"])

export function AddressControl({ id, value, onChange, onBlur, disabled, invalid, controlRef }: ControlProps) {
  const { m } = useI18n()
  const answer = (typeof value === "object" && value !== null ? value : {}) as Record<string, string | undefined>
  return (
    // Leaving one box for the next isn't leaving the question.
    <div role="group" aria-labelledby={`${id}-label`} className="grid grid-cols-2 gap-3" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onBlur?.()}>
      {PARTS.map((part, i) => {
        const partId = i === 0 ? id : `${id}-${part.key}`
        return (
          <div key={part.key} className={cn("flex flex-col gap-1", !part.half && "col-span-2")}>
            <label htmlFor={partId} className="text-xs text-muted-foreground">
              {m[part.text]}
            </label>
            <Input
              ref={i === 0 ? (controlRef as React.Ref<HTMLInputElement>) : undefined}
              id={partId}
              disabled={disabled}
              maxLength={200}
              autoComplete={part.autoComplete}
              aria-invalid={(invalid && MAIN.has(part.key) && !answer[part.key]?.trim()) || undefined}
              value={answer[part.key] ?? ""}
              onChange={(e) => onChange?.({ ...answer, [part.key]: e.target.value })}
            />
          </div>
        )
      })}
    </div>
  )
}
