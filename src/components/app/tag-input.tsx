"use client"

import { XIcon } from "lucide-react"
import { useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export const TagChip = ({ tag, onRemove, className }: { tag: string; onRemove?: () => void; className?: string }) => (
  <span className={cn("inline-flex max-w-40 items-center gap-1 rounded-full border bg-muted/50 px-2 py-0.5 text-xs", className)}>
    <span className="truncate">{tag}</span>
    {onRemove && (
      <button type="button" aria-label={`Remove ${tag}`} className="-mr-1 rounded-full p-0.5 hover:bg-muted-foreground/20" onClick={onRemove}>
        <XIcon className="size-3" />
      </button>
    )}
  </span>
)

/** Free text turned into chips with Enter or a comma. Known values are suggested. */
export function TagInput({
  value,
  onChange,
  suggestions = [],
  max = 20,
  maxLength = 40,
  disabled,
  label,
  placeholder = "Add a tag",
  id,
  invalid,
}: {
  value: string[]
  onChange: (tags: string[]) => void
  suggestions?: string[]
  max?: number
  maxLength?: number
  disabled?: boolean
  label: string
  placeholder?: string
  id?: string
  invalid?: boolean
}) {
  const [text, setText] = useState("")
  const listId = useId()
  const add = (raw: string) => {
    const next = raw
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t && !value.some((v) => v.toLowerCase() === t.toLowerCase()))
    if (next.length) onChange([...value, ...new Set(next)].slice(0, max))
    setText("")
  }

  return (
    <div className="flex flex-col gap-1.5">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {value.map((t) => (
            <li key={t}>
              <TagChip tag={t} className={maxLength > 60 ? "max-w-64" : undefined} onRemove={disabled ? undefined : () => onChange(value.filter((v) => v !== t))} />
            </li>
          ))}
        </ul>
      )}
      {!disabled && value.length < max && (
        <>
          <Input
            id={id}
            className="h-8"
            list={suggestions.length ? listId : undefined}
            aria-label={label}
            aria-invalid={invalid || undefined}
            maxLength={maxLength}
            placeholder={placeholder}
            value={text}
            onChange={(e) => {
              const typed = e.target.value
              // Picking a suggestion fills the box in one go; typing never does.
              const picked = typed.length - text.length > 1 && suggestions.includes(typed)
              if (picked || typed.endsWith(",")) add(typed)
              else setText(typed)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                add(text)
              } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1))
            }}
            onBlur={() => add(text)}
          />
          {suggestions.length > 0 && (
            <datalist id={listId}>
              {suggestions
                .filter((s) => !value.includes(s))
                .map((s) => (
                  <option key={s} value={s} />
                ))}
            </datalist>
          )}
        </>
      )}
    </div>
  )
}
