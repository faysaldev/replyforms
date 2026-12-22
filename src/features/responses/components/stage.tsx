"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { STAGES, stageOf, type Stage } from "../types"

export function StageLabel({ stage, className }: { stage: Stage; className?: string }) {
  const { label, dot } = stageOf(stage)
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", className)}>
      <span className={cn("size-2 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  )
}

export function StageSelect({ value, onChange, disabled, id }: { value: Stage; onChange: (stage: Stage) => void; disabled?: boolean; id?: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Stage)} disabled={disabled}>
      <SelectTrigger id={id} size="sm" className="w-full" aria-label="Stage">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STAGES.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            <StageLabel stage={s.id} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
