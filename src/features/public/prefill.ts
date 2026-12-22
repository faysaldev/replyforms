import type { FieldType, FormDefinition, FormField } from "@/features/forms/types"
import type { Answers } from "@/features/logic/engine"

/** Questions that can be filled from the link (server: PREFILLABLE_TYPES). */
export const PREFILLABLE_TYPES: ReadonlySet<FieldType> = new Set<FieldType>([
  "short_text", "long_text", "email", "phone", "number", "currency", "url", "single_choice", "multi_choice", "dropdown",
  "multi_select", "picture_choice", "rating", "scale", "nps", "date", "time",
])

const MAX_TEXT = 500
const LONG_TEXT = 5000
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Option ids for "Red,Blue": matched by id or by label, in any language of the form. */
function optionIds(def: FormDefinition, field: FormField, values: string[]): string[] {
  const texts = Object.values(def.translations)
  const find = (text: string) => field.options?.find((o) => o.id === text.trim() || same(o.label, text) || texts.some((t) => same(t[`f.${field.id}.o.${o.id}`] ?? "", text)))?.id
  const ids = values.flatMap((value) => {
    if (!value.trim()) return []
    const whole = find(value) // a label may contain a comma itself
    return whole ? [whole] : value.split(",").map(find)
  })
  return [...new Set(ids.filter((id): id is string => id !== undefined))]
}

const RANGES: Partial<Record<FieldType, (field: FormField) => [number, number]>> = {
  rating: (f) => [1, f.validation?.max ?? 5],
  scale: (f) => [f.validation?.min ?? 1, f.validation?.max ?? 10],
  nps: () => [0, 10],
}

/** One question's value from the link, or undefined when it doesn't fit the question. */
export function prefillValue(def: FormDefinition, field: FormField, values: string[]): unknown {
  const text = values[0]?.trim() ?? ""
  if (!text) return undefined
  const range = RANGES[field.type]?.(field)
  if (range) {
    const n = Number(text)
    return Number.isInteger(n) && n >= range[0] && n <= range[1] ? n : undefined
  }
  switch (field.type) {
    case "single_choice":
    case "dropdown":
      return optionIds(def, field, [text])[0]
    case "multi_choice":
    case "multi_select":
    case "picture_choice": {
      const ids = optionIds(def, field, values)
      if (ids.length === 0) return undefined
      return field.type === "picture_choice" && !field.multiple ? ids.slice(0, 1) : ids
    }
    case "number":
    case "currency":
      return Number.isFinite(Number(text)) ? text : undefined
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined
    case "time":
      return /^\d{2}:\d{2}$/.test(text) ? text : undefined
    case "long_text":
      return text.slice(0, LONG_TEXT)
    default:
      return text.slice(0, MAX_TEXT)
  }
}

/**
 * Answers in the link: ?utm_source=newsletter fills the hidden field named "utm_source",
 * ?name=Ann the question whose link name is "name". Without a link name, a question's id works.
 */
export function valuesFromLink(def: FormDefinition, params: Pick<URLSearchParams, "getAll">): { hidden: Record<string, string>; visible: Answers } {
  const hidden: Record<string, string> = {}
  const visible: Answers = {}
  for (const field of Object.values(def.fields)) {
    if (field.type === "hidden") {
      const value = field.label ? params.getAll(field.label)[0] : undefined
      if (value) hidden[field.id] = value.slice(0, MAX_TEXT)
    } else if (PREFILLABLE_TYPES.has(field.type)) {
      const value = prefillValue(def, field, params.getAll(field.prefillKey || field.id))
      if (value !== undefined) visible[field.id] = value
    }
  }
  return { hidden, visible }
}
