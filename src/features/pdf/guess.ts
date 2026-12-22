import { fieldTitle, FIELD_REGISTRY } from "@/features/builder/fields/registry"
import { orderedFields } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import type { PdfField } from "./api"

export interface Source {
  id: string
  label: string
}

/** What can fill a box: answers, and for checkboxes one option of a choice question. */
export function sourcesFor(def: FormDefinition, kind: PdfField["kind"]): Source[] {
  const questions = orderedFields(def).filter((f) => FIELD_REGISTRY[f.type].input && f.type !== "signature" && f.type !== "file_upload")
  return [
    ...questions.flatMap((f) => {
      const label = fieldTitle(f, def)
      const perOption = kind === "checkbox" && f.options && f.type !== "matrix" && f.type !== "product_list" && f.type !== "ranking"
      return perOption ? f.options!.map((o) => ({ id: `${f.id}#${o.id}`, label: `${label}: ${o.label || "Empty option"}` })) : [{ id: f.id, label }]
    }),
    ...(kind === "checkbox"
      ? []
      : [
          { id: "submitted_at", label: "Date of the response" },
          { id: "response_id", label: "Response number" },
        ]),
  ]
}

const words = (text: string) =>
  text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1)

/** Matches boxes to questions by their names, so most mappings are right from the start. */
export function guessMapping(def: FormDefinition, fields: PdfField[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const field of fields) {
    const wanted = words(field.name)
    if (wanted.length === 0) continue
    const scored = sourcesFor(def, field.kind).map((s) => {
      const has = new Set(words(s.label))
      return { id: s.id, score: wanted.filter((w) => has.has(w)).length / Math.max(wanted.length, has.size) }
    })
    const best = scored.reduce((a, b) => (b.score > a.score ? b : a), { id: "", score: 0 })
    if (best.score >= 0.5) out[field.name] = best.id
  }
  return out
}
