import type { FormDefinition } from "@/features/forms/types"
import { FIELD_REGISTRY } from "../fields/registry"

const READING_WPM = 230

/** Rough time to complete in seconds: per-field input time plus reading time for text blocks. */
export function estimateSeconds(def: FormDefinition): number {
  let total = 0
  for (const field of Object.values(def.fields)) {
    total += FIELD_REGISTRY[field.type].seconds
    if (field.type === "text_block" && field.description) {
      total += (field.description.trim().split(/\s+/).length / READING_WPM) * 60
    }
  }
  return Math.round(total)
}

export function formatDuration(seconds: number): string {
  if (seconds === 0) return "0 min"
  if (seconds < 60) return "< 1 min"
  return `${Math.round(seconds / 60)} min`
}
