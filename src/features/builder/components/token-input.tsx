"use client"

import { BracesIcon } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Textarea } from "@/components/ui/textarea"
import type { FormDefinition } from "@/features/forms/types"
import { pipedIds, plainLabel } from "@/features/logic/piping"
import { cn } from "@/lib/utils"
import { FIELD_REGISTRY, fieldTitle } from "../fields/registry"
import { orderedFields } from "../lib/definition"

export interface TextToken {
  id: string
  label: string
}

/** What a text may insert: answers given before it, calculations and, at the end, the quiz score. */
export function textTokens(def: FormDefinition, { before, atEnd = false }: { before?: string; atEnd?: boolean }): TextToken[] {
  const fields = orderedFields(def)
  const until = before === undefined ? fields.length : fields.findIndex((f) => f.id === before)
  return [
    ...fields.slice(0, Math.max(0, until)).flatMap((f) => (FIELD_REGISTRY[f.type].input && f.type !== "signature" ? [{ id: f.id, label: fieldTitle(f, def) }] : [])),
    ...def.variables.map((v) => ({ id: v.id, label: v.name.trim() || "Untitled calculation" })),
    ...(atEnd && def.quiz.enabled
      ? [
          { id: "score", label: "Quiz score" },
          { id: "percent", label: "Quiz score in %" },
        ]
      : []),
    { id: "form", label: "Form title" },
  ]
}

/** A text box that can insert earlier answers. Inserted answers are spelled out underneath. */
export function TokenTextarea({
  def,
  tokens,
  value,
  onChange,
  disabled,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Textarea>, "value" | "onChange"> & { def: FormDefinition; tokens: TextToken[]; value: string; onChange: (value: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null)
  /** Where the cursor was: opening the menu moves the focus away. */
  const caret = useRef<[number, number] | null>(null)
  const insert = (id: string) => {
    const [from, to] = caret.current ?? [value.length, value.length]
    onChange(`${value.slice(0, from)}{{${id}}}${value.slice(to)}`)
    const at = from + id.length + 4
    requestAnimationFrame(() => {
      box.current?.focus()
      box.current?.setSelectionRange(at, at)
    })
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <Textarea
          ref={box}
          value={value}
          disabled={disabled}
          className={cn("pr-9", className)}
          onChange={(e) => onChange(e.target.value)}
          onSelect={(e) => {
            caret.current = [e.currentTarget.selectionStart, e.currentTarget.selectionEnd]
          }}
          {...props}
        />
        {!disabled && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-xs" className="absolute top-1.5 right-1.5" aria-label="Insert an answer" title="Insert an answer">
                <BracesIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-72 w-64 overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Insert here</DropdownMenuLabel>
              {tokens.map((t) => (
                <DropdownMenuItem key={t.id} onSelect={() => insert(t.id)}>
                  <span className="truncate">{t.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {pipedIds(value).length > 0 && <p className="text-xs break-words text-muted-foreground">Reads: {plainLabel(def, value)}</p>}
    </div>
  )
}
