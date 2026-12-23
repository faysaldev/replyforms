import type { FormDefinition } from "@/features/forms/types"
import { FIELD_REGISTRY } from "../fields/registry"

/**
 * Problems found when publishing, by what they are about: a question's id, `logic:<id>`,
 * `page:<id>`, `fields` (nothing to answer), `settings`, or `form` for anything else.
 */
export type Issues = Record<string, string[]>

/** Drops what an edit solved: an empty page that got a question or is gone, a question that was deleted. */
export function stillWrong(issues: Issues, def: FormDefinition): Issues {
  const kept = Object.entries(issues).filter(([key]) => {
    const [kind, id] = key.split(":")
    if (kind === "page") return def.pages.some((p) => p.id === id && p.fieldIds.length === 0) && def.pages.length > 1
    if (kind === "logic") return [...def.logic, ...def.variables, ...def.calculations, ...def.endings].some((x) => x.id === id)
    if (key === "fields") return !Object.values(def.fields).some((f) => FIELD_REGISTRY[f.type].input)
    return key === "settings" || key === "form" || key in def.fields
  })
  return kept.length === Object.keys(issues).length ? issues : Object.fromEntries(kept)
}

/** What the bar above the canvas says. Pages may have moved since, so their numbers are today's. */
export function formProblems(issues: Issues, def: FormDefinition): string[] {
  const empty = def.pages.flatMap((p, i) => (issues[`page:${p.id}`] ? [`${p.title || `Page ${i + 1}`} is empty`] : []))
  return [...(issues.form ?? []), ...(issues.fields ?? []), ...empty, ...(issues.settings ?? [])]
}
