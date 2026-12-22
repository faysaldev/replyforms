import type { FormDefinition, FormField } from "@/features/forms/types"

/**
 * Answer piping: "Thanks, {{nameFieldId}}" or, with a fallback for an empty answer,
 * "Hi {{nameFieldId|there}}". Tokens are question ids, calculation ids, or `form`,
 * `score`, `percent`. Copy of replyforms-server forms.piping.ts.
 */
const TOKEN = /\{\{\s*([A-Za-z0-9_-]{1,40})\s*(?:\|([^{}]{0,100}))?\}\}/g

export type Lookup = (id: string) => string | undefined

export function pipe(template: string, lookup: Lookup, encode: (value: string) => string = (v) => v): string {
  if (!template.includes("{{")) return template
  return template.replace(TOKEN, (_, id: string, fallback: string | undefined) => encode(lookup(id) || (fallback ?? "").trim()))
}

/** Ids a text refers to. */
export const pipedIds = (template: string | undefined) => (template?.includes("{{") ? [...template.matchAll(TOKEN)].map((m) => m[1]!) : [])

const BUILT_IN = new Set(["form", "score", "percent"])

/** For places without answers (column headers, emails, editors): tokens become [Question text]. */
export function plainLabel(def: Pick<FormDefinition, "fields" | "variables">, text: string, depth = 0): string {
  return pipe(text, (id) => {
    if (BUILT_IN.has(id)) return `[${id}]`
    const name = def.fields[id]?.label ?? def.variables?.find((v) => v.id === id)?.name
    return `[${name === undefined ? "…" : depth > 0 ? pipe(name, () => "…") : plainLabel(def, name, depth + 1).trim() || "Untitled question"}]`
  })
}

/** Tokens in question texts must point at something asked earlier. Returns a message or null. */
export function pipingIssue(def: FormDefinition, field: FormField, order: string[]): string | null {
  const position = order.indexOf(field.id)
  for (const id of [...pipedIds(field.label), ...pipedIds(field.description)]) {
    if (id === "form" || def.variables?.some((v) => v.id === id)) continue
    if (id === "score" || id === "percent") return "The quiz score is only known at the end, so it can only be used in endings"
    const source = def.fields[id]
    if (!source) return "This text inserts an answer from a question that no longer exists"
    if (order.indexOf(id) >= position) return `This text inserts “${plainLabel(def, source.label) || "an answer"}”, which is asked later`
  }
  return null
}
