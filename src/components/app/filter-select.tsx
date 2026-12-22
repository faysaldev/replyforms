"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const ANY = "any"

/** A dropdown that narrows a list; its first option takes the filter off again. */
export function FilterSelect({
  label,
  value,
  any,
  options,
  onChange,
}: {
  label: string
  value: string | undefined
  any: string
  options: readonly { id: string; label: string }[]
  onChange: (value: string | null) => void
}) {
  return (
    <Select value={value ?? ANY} onValueChange={(v) => onChange(v === ANY ? null : v)}>
      <SelectTrigger size="sm" className="max-w-44" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            <span className="truncate">{o.label}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
