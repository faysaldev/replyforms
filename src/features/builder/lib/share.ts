import type { FormDefinition, FormField } from "@/features/forms/types"
import { PREFILLABLE_TYPES } from "@/features/public/prefill"
import { orderedFields } from "./definition"

export type EmbedKind = "inline" | "popup" | "panel" | "tab" | "page" | "iframe"
export type EmbedSide = "right" | "left"

const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

export function embedCode(kind: EmbedKind, o: { origin: string; slug: string; title: string; side: EmbedSide; label: string }): string {
  const title = attribute(o.title)
  const side = `data-side="${o.side}"`
  const script = `\n<script async src="${o.origin}/embed.js"></script>`
  switch (kind) {
    case "inline":
      return `<div data-replyforms="${o.slug}" data-title="${title}"></div>${script}`
    case "popup":
      return `<button data-replyforms-popup="${o.slug}" data-title="${title}">${attribute(o.label)}</button>${script}`
    case "panel":
      return `<button data-replyforms-panel="${o.slug}" ${side} data-title="${title}">${attribute(o.label)}</button>${script}`
    case "tab":
      return `<div data-replyforms-tab="${o.slug}" ${side} data-label="${attribute(o.label)}" data-title="${title}"></div>${script}`
    case "page":
      return `<div data-replyforms-page="${o.slug}" data-title="${title}"></div>${script}`
    case "iframe":
      return `<iframe src="${o.origin}/embed/${o.slug}" title="${title}" style="width:100%;min-height:600px;border:0" loading="lazy"></iframe>`
  }
}

/** The name a question or hidden field has in the link, if it can be filled that way. Sensitive answers don't belong in a link, unless someone gave the question a name for it. */
export const linkName = (f: FormField) =>
  (f.type === "hidden" ? f.label : PREFILLABLE_TYPES.has(f.type) ? f.prefillKey || (f.sensitive ? undefined : f.id) : undefined) || undefined

export const linkFields = (def: FormDefinition) => orderedFields(def).filter((f) => linkName(f))

export function prefilledLink(link: string, def: FormDefinition, values: Record<string, string>, language?: string): string {
  const params = new URLSearchParams()
  if (language) params.set("lang", language)
  for (const field of linkFields(def)) {
    const value = values[field.id]?.trim()
    if (value) params.set(linkName(field)!, value)
  }
  const query = params.toString()
  return query ? `${link}?${query}` : link
}
