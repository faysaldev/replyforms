import type { FormField } from "@/features/forms/types"
import { appointmentText } from "./appointment"

/** Copy of replyforms-server forms.answerText.ts. What answerText needs to know about a question (a field, or a responses column). */
export type AnswerSource = Pick<FormField, "type"> & {
  options?: { id: string; label: string; value?: number }[]
  rows?: { id: string; label: string }[]
  currency?: string | null
}

const ADDRESS_ORDER = ["line1", "line2", "city", "region", "postalCode", "country"] as const
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

export function money(amount: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount)
  } catch {
    return `${amount} ${currency}`
  }
}

/** One answer as plain text (CSV cells, emails, webhooks, piping). Option ids become their labels. */
export function answerText(source: AnswerSource, value: unknown, separator = "; "): string {
  if (value === undefined || value === null || value === "") return ""
  const label = (id: unknown) => source.options?.find((o) => o.id === id)?.label ?? String(id)
  if (Array.isArray(value)) {
    if (value.every((f) => isObject(f) && "fileId" in f)) return value.map((f) => String((f as { name: unknown }).name)).join(separator)
    if (source.type === "ranking") return value.map((id, i) => `${i + 1}. ${label(id)}`).join(separator)
    return value.map(label).join(separator)
  }
  if (isObject(value)) {
    switch (source.type) {
      case "matrix":
        return (source.rows ?? [])
          .filter((r) => value[r.id] !== undefined)
          .map((r) => `${r.label}: ${[value[r.id]].flat().map(label).join(", ")}`)
          .join(separator)
      case "address":
        return ADDRESS_ORDER.map((part) => value[part])
          .filter(Boolean)
          .join(", ")
      case "product_list": {
        const lines = Object.entries(value).map(([id, n]) => ({ id, n: Number(n), price: source.options?.find((o) => o.id === id)?.value ?? 0 }))
        const total = lines.reduce((sum, l) => sum + l.n * l.price, 0)
        return [...lines.map((l) => `${l.n} × ${label(l.id)}`), `Total ${money(total, source.currency ?? undefined)}`].join(separator)
      }
      case "appointment":
        return appointmentText(value)
      case "signature": {
        const when = typeof value.signedAt === "string" ? `, ${value.signedAt.replace("T", " ").slice(0, 16)} UTC` : ""
        return value.kind === "typed" ? `${String(value.name)} (typed${when})` : `Signed (drawn${when})`
      }
      default:
        return JSON.stringify(value)
    }
  }
  if (source.type === "single_choice" || source.type === "dropdown") return label(value)
  if (source.type === "consent") return value === true ? "Yes" : "No"
  return String(value)
}
