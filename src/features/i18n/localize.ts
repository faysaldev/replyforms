import type { FormDefinition, FormField } from "@/features/forms/types"

/**
 * Typed translations. The definition holds the default language; `translations[lang]` holds
 * the same texts by key. A missing translation falls back to the default text.
 * Copy of replyforms-server forms.i18n.ts.
 *
 * Keys: `form.title`, `form.description`, `settings.<name>`, `f.<fieldId>.<prop>`,
 * `f.<fieldId>.o.<optionId>`, `f.<fieldId>.r.<rowId>`, `p.<pageId>.title`, `e.<endingId>.<prop>`.
 */
export type Translate = (key: string, fallback: string) => string

const textsFor = (def: Pick<FormDefinition, "translations">, language: string | null | undefined) =>
  language ? (def.translations as Record<string, Record<string, string>> | undefined)?.[language] : undefined

export function translator(def: Pick<FormDefinition, "translations">, language: string | null | undefined): Translate {
  const texts = textsFor(def, language)
  return (key, fallback) => texts?.[key]?.trim() || fallback
}

/** Is this a language the form is offered in? Returns it, or the form's default. */
export function formLanguage(def: Pick<FormDefinition, "languages">, wanted: string | null | undefined): string | null {
  if (!def.languages?.others?.length) return null
  return wanted && (def.languages.others as string[]).includes(wanted) ? wanted : def.languages.default
}

const TEXT_PROPS = ["label", "description", "placeholder", "minLabel", "maxLabel"] as const

export function localizeField(field: FormField, t: Translate): FormField {
  const out: FormField = { ...field }
  // Hidden fields' labels are link parameter names, not text.
  if (field.type !== "hidden") for (const prop of TEXT_PROPS) if (field[prop]) out[prop] = t(`f.${field.id}.${prop}`, field[prop]!)
  if (field.options) out.options = field.options.map((o) => ({ ...o, label: t(`f.${field.id}.o.${o.id}`, o.label) }))
  if (field.rows) out.rows = field.rows.map((r) => ({ ...r, label: t(`f.${field.id}.r.${r.id}`, r.label) }))
  return out
}

/** The whole definition in another language (same ids, so answers and logic are unaffected). */
export function localizeDefinition(def: FormDefinition, language: string | null | undefined): FormDefinition {
  if (!textsFor(def, language)) return def
  const t = translator(def, language)
  return {
    ...def,
    pages: def.pages.map((p) => (p.title ? { ...p, title: t(`p.${p.id}.title`, p.title) } : p)),
    fields: Object.fromEntries(Object.entries(def.fields).map(([id, f]) => [id, localizeField(f, t)])),
  }
}
