import type { FormDefinition } from "@/features/forms/types"
import { answerText, money } from "@/features/logic/answer-text"
import type { Answers } from "@/features/logic/engine"
import { pipe, type Lookup } from "@/features/logic/piping"

const isNamed = (v: unknown): v is { name: string }[] => Array.isArray(v) && v.length > 0 && v.every((f) => typeof f === "object" && f !== null && "name" in f)

/** Plain text of each question and total for {{tokens}} on screen. Pass a localised definition. */
export function answerLookup(title: string, def: FormDefinition, answers: Answers, variables: Record<string, number>): Lookup {
  return (id) => {
    if (id === "form") return title
    const variable = def.variables.find((v) => v.id === id)
    if (variable) return variable.currency ? money(variables[id] ?? 0, variable.currency) : String(variables[id] ?? 0)
    const field = def.fields[id]
    const value = answers[id]
    if (!field) return undefined
    return isNamed(value) ? value.map((f) => f.name).join(", ") : answerText(field, value, ", ")
  }
}

/** Fills every {{token}} respondents can see in the form's questions. */
export function pipeField<F extends FormDefinition["fields"][string]>(field: F, lookup: Lookup): F {
  if (!field.label.includes("{{") && !field.description?.includes("{{")) return field
  return { ...field, label: pipe(field.label, lookup), ...(field.description ? { description: pipe(field.description, lookup) } : {}) }
}

