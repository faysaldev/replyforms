"use client"

import type { ControlProps } from "./types"

type Value = Record<string, string | string[] | undefined>

/** One question per row, the same answers for each. Phones get a stacked list instead of a wide table. */
export function MatrixControl({ field, id, value, onChange, onBlur, disabled, controlRef }: ControlProps) {
  const rows = field.rows ?? []
  const columns = field.options ?? []
  const answer = (typeof value === "object" && value !== null ? value : {}) as Value
  const picked = (row: string, column: string) => [answer[row] ?? []].flat().includes(column)
  const pick = (row: string, column: string) => {
    if (!field.multiple) return onChange?.({ ...answer, [row]: column })
    const now = [answer[row] ?? []].flat()
    onChange?.({ ...answer, [row]: now.includes(column) ? now.filter((c) => c !== column) : [...now, column] })
  }

  return (
    <div
      ref={controlRef as React.Ref<HTMLDivElement>}
      id={id}
      tabIndex={-1}
      className="flex flex-col gap-3 outline-none sm:gap-0 sm:divide-y sm:rounded-xl sm:border"
      onBlur={onBlur}
    >
      <div
        className="hidden gap-2 px-3 py-2 text-xs font-medium text-muted-foreground sm:grid"
        style={{ gridTemplateColumns: `minmax(8rem,1.5fr) repeat(${columns.length}, minmax(0,1fr))` }}
        aria-hidden
      >
        <span />
        {columns.map((c) => (
          <span key={c.id} className="text-center break-words">
            {c.label}
          </span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.id}
          role={field.multiple ? "group" : "radiogroup"}
          aria-label={row.label}
          className="flex flex-col gap-2 rounded-xl border p-3 sm:grid sm:items-center sm:gap-2 sm:rounded-none sm:border-0"
          style={{ gridTemplateColumns: `minmax(8rem,1.5fr) repeat(${columns.length}, minmax(0,1fr))` }}
        >
          <span className="text-sm font-medium break-words sm:font-normal">{row.label || "Empty row"}</span>
          {columns.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2.5 rounded-md py-1 text-sm hover:bg-muted sm:justify-center">
              <input
                type={field.multiple ? "checkbox" : "radio"}
                name={`${id}-${row.id}`}
                className="size-4 shrink-0 cursor-pointer accent-[var(--primary)]"
                checked={picked(row.id, c.id)}
                disabled={disabled}
                onChange={() => pick(row.id, c.id)}
              />
              <span className="sm:sr-only">{c.label}</span>
            </label>
          ))}
        </div>
      ))}
    </div>
  )
}
