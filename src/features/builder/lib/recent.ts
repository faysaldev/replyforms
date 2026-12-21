import type { FieldType } from "@/features/forms/types"
import { FIELD_REGISTRY } from "../fields/registry"

const KEY = "ff:recent-fields"
const MAX = 5

export function readRecent(): FieldType[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown
    return Array.isArray(parsed) ? parsed.filter((t): t is FieldType => typeof t === "string" && t in FIELD_REGISTRY).slice(0, MAX) : []
  } catch {
    return []
  }
}

export function pushRecent(type: FieldType): FieldType[] {
  const next = [type, ...readRecent().filter((t) => t !== type)].slice(0, MAX)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: recents are a convenience */
  }
  return next
}
