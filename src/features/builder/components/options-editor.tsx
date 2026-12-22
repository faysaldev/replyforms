"use client"

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { FieldOption } from "@/features/forms/types"
import { ImageUpload } from "@/features/forms/components/image-upload"
import { newId } from "../lib/ids"
import { pasteOptions, pastedLines } from "../lib/options"

interface OptionsEditorProps {
  options: FieldOption[]
  onChange: (next: FieldOption[], coalesceKey?: string) => void
  disabled?: boolean
  /** What one of them is called: option, row, column, product. */
  noun?: string
  /** Shows a number per option, under this heading: "Points", "Price". */
  valueLabel?: string
  /** Shows a picture per option, uploaded to this workspace. */
  imagesIn?: string
  max?: number
}

/**
 * Edits a choice field's options. Enter adds the next option; pasting several lines
 * creates one option per line.
 */
export function OptionsEditor({ options, onChange, disabled, noun = "option", valueLabel, imagesIn, max = 200 }: OptionsEditorProps) {
  const name = noun[0]!.toUpperCase() + noun.slice(1)
  const patch = (id: string, change: Partial<FieldOption>, key?: string) =>
    onChange(
      options.map((o) => (o.id === id ? { ...o, ...change } : o)),
      key,
    )
  const list = useRef<HTMLOListElement>(null)
  const focusOption = (index: number) => requestAnimationFrame(() => list.current?.querySelectorAll<HTMLInputElement>("input[data-label]")[index]?.focus())

  const insertAfter = (index: number, labels: string[]) => {
    if (options.length >= max) return
    const fresh = labels.slice(0, max - options.length).map((label) => ({ id: newId(), label }))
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
      {valueLabel && <p className="text-right text-xs text-muted-foreground">{valueLabel}</p>}
      <ol ref={list} className="flex flex-col gap-1.5">
        {options.map((option, i) => (
          <li key={option.id} className="group/opt flex items-center gap-1">
            <span className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span>
            {imagesIn && (
              <ImageUpload
                compact
                workspaceId={imagesIn}
                fileId={option.imageFileId}
                label={`picture for ${option.label || `${noun} ${i + 1}`}`}
                disabled={disabled}
                onChange={(id) => patch(option.id, { imageFileId: id ?? undefined })}
              />
            )}
            <Input
              data-label
              value={option.label}
              disabled={disabled}
              aria-label={`${name} ${i + 1}`}
              maxLength={200}
              className="h-8"
              onChange={(e) => patch(option.id, { label: e.target.value }, `option.${option.id}`)}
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
                const lines = pastedLines(e.clipboardData.getData("text"))
                if (lines.length < 2) return // a single line pastes like normal text
                e.preventDefault()
                const { selectionStart, selectionEnd, value } = e.currentTarget
                onChange(pasteOptions(options, i, lines, { start: selectionStart ?? value.length, end: selectionEnd ?? value.length }))
              }}
            />
            {valueLabel && (
              <Input
                type="number"
                step="any"
                aria-label={`${valueLabel} of ${option.label || `${noun} ${i + 1}`}`}
                className="h-8 w-20 shrink-0"
                disabled={disabled}
                placeholder="0"
                value={option.value ?? ""}
                onChange={(e) => patch(option.id, { value: e.target.value === "" ? undefined : Number(e.target.value) }, `value.${option.id}`)}
              />
            )}
            {!disabled && (
              <div className="flex opacity-0 transition-opacity group-focus-within/opt:opacity-100 group-hover/opt:opacity-100">
                <Button variant="ghost" size="icon-xs" aria-label={`Move ${noun} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUpIcon />
                </Button>
                <Button variant="ghost" size="icon-xs" aria-label={`Move ${noun} ${i + 1} down`} disabled={i === options.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDownIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${noun} ${i + 1}`}
                  disabled={options.length <= 1}
                  onClick={() => onChange(options.filter((o) => o.id !== option.id))}
                >
                  <XIcon />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!disabled && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          disabled={options.length >= max}
          onClick={() => insertAfter(options.length - 1, [`${name} ${options.length + 1}`])}
        >
          <PlusIcon data-icon="inline-start" />
          Add {noun}
        </Button>
      )}
      {!disabled && <p className="text-xs text-muted-foreground">Tip: paste a list to add many at once.</p>}
    </div>
  )
}
