"use client"

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { FieldOption } from "@/features/forms/types"
import { newId } from "../lib/ids"

/**
 * Edits a choice field's options. Enter adds the next option; pasting several lines
 * creates one option per line.
 */
export function OptionsEditor({ options, onChange, disabled }: { options: FieldOption[]; onChange: (next: FieldOption[], coalesceKey?: string) => void; disabled?: boolean }) {
  const list = useRef<HTMLOListElement>(null)
  const focusOption = (index: number) => requestAnimationFrame(() => list.current?.querySelectorAll("input")[index]?.focus())

  const insertAfter = (index: number, labels: string[]) => {
    const fresh = labels.map((label) => ({ id: newId(), label }))
    onChange([...options.slice(0, index + 1), ...fresh, ...options.slice(index + 1)])
    focusOption(index + fresh.length)
  }
  const move = (index: number, dir: -1 | 1) => {
    const next = options.slice()
    const [item] = next.splice(index, 1)
    next.splice(index + dir, 0, item!)
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-2">
      <ol ref={list} className="flex flex-col gap-1.5">
        {options.map((option, i) => (
          <li key={option.id} className="group/opt flex items-center gap-1">
            <span className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span>
            <Input
              value={option.label}
              disabled={disabled}
              aria-label={`Option ${i + 1}`}
              maxLength={200}
              className="h-8"
              onChange={(e) => onChange(options.map((o) => (o.id === option.id ? { ...o, label: e.target.value } : o)), `option.${option.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  insertAfter(i, [""])
                } else if (e.key === "Backspace" && option.label === "" && options.length > 1) {
                  e.preventDefault()
                  onChange(options.filter((o) => o.id !== option.id))
                  focusOption(Math.max(0, i - 1))
                }
              }}
              onPaste={(e) => {
                const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
                if (lines.length < 2) return
                e.preventDefault()
                const [first, ...rest] = lines
                const updated = options.map((o) => (o.id === option.id ? { ...o, label: (o.label + first).slice(0, 200) } : o))
                const fresh = rest.map((label) => ({ id: newId(), label: label.slice(0, 200) }))
                onChange([...updated.slice(0, i + 1), ...fresh, ...updated.slice(i + 1)])
              }}
            />
            {!disabled && (
              <div className="flex opacity-0 transition-opacity group-focus-within/opt:opacity-100 group-hover/opt:opacity-100">
                <Button variant="ghost" size="icon-xs" aria-label={`Move option ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUpIcon />
                </Button>
                <Button variant="ghost" size="icon-xs" aria-label={`Move option ${i + 1} down`} disabled={i === options.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDownIcon />
                </Button>
                <Button variant="ghost" size="icon-xs" aria-label={`Remove option ${i + 1}`} disabled={options.length <= 1} onClick={() => onChange(options.filter((o) => o.id !== option.id))}>
                  <XIcon />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!disabled && (
        <Button variant="outline" size="sm" className="self-start" onClick={() => insertAfter(options.length - 1, [`Option ${options.length + 1}`])}>
          <PlusIcon data-icon="inline-start" />
          Add option
        </Button>
      )}
      {!disabled && <p className="text-xs text-muted-foreground">Tip: paste a list to add many options at once.</p>}
    </div>
  )
}
