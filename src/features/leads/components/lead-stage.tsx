"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { LEAD_STAGES, leadStageOf, type LeadStage } from "../types"

export function LeadStageLabel({ stage }: { stage: LeadStage }) {
  const { label, dot } = leadStageOf(stage)
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className={cn("size-2 rounded-full", dot)} aria-hidden />
      {label}
    </span>
  )
}

/** With `keep`, "no change" is a choice too (automations). */
export function LeadStageSelect({
  value,
  onChange,
  disabled,
  id,
  keep,
}: {
  value: LeadStage | undefined
  onChange: (stage: LeadStage | undefined) => void
  disabled?: boolean
  id?: string
  keep?: string
}) {
  return (
    <Select value={value ?? "keep"} onValueChange={(v) => onChange(v === "keep" ? undefined : (v as LeadStage))} disabled={disabled}>
      <SelectTrigger id={id} size="sm" className="w-full" aria-label="Stage">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {keep && <SelectItem value="keep">{keep}</SelectItem>}
        {LEAD_STAGES.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            <LeadStageLabel stage={s.id} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
