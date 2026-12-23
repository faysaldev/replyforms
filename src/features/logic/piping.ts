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

export interface TextToken {
  id: string
  /** Shown when the answer is empty. */
  fallback: string
  /** As written, e.g. {{name|there}}. */
  raw: string
}

/** A text cut at its tokens, without empty pieces. */
export function textParts(text: string): (string | TextToken)[] {
  const parts: (string | TextToken)[] = []
  let from = 0
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > from) parts.push(text.slice(from, m.index))
    parts.push({ id: m[1]!, fallback: (m[2] ?? "").trim(), raw: m[0] })
    from = m.index + m[0].length
  }
  if (from < text.length) parts.push(text.slice(from))
  return parts
}

/** Ids a text refers to. */
export const pipedIds = (template: string | undefined) => (template?.includes("{{") ? [...template.matchAll(TOKEN)].map((m) => m[1]!) : [])

const BUILT_IN = new Map([
  ["form", "Form title"],
  ["score", "Quiz score"],
  ["percent", "Quiz score in %"],
])

/** What an inserted answer is called; null when its question is gone. */
export function tokenName(def: Pick<FormDefinition, "fields" | "variables">, id: string): string | null {
  const own = def.fields[id]?.label ?? def.variables?.find((v) => v.id === id)?.name
  if (own === undefined) return BUILT_IN.get(id) ?? null
  return plainLabel(def, own, 1).trim() || "Untitled question"
}

/** For places without answers (column headers, emails, editors): tokens become [Question text]. */
export function plainLabel(def: Pick<FormDefinition, "fields" | "variables">, text: string, depth = 0): string {
  return pipe(text, (id) => {
    if (BUILT_IN.has(id)) return `[${BUILT_IN.get(id)}]`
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
