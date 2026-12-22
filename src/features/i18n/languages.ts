import type { Language } from "@/features/forms/types"

/** Languages with built-in texts (server: LANGUAGES), under their own names. */
export const LANGUAGE_NAMES: Record<Language, { english: string; own: string }> = {
  en: { english: "English", own: "English" },
  es: { english: "Spanish", own: "Español" },
  fr: { english: "French", own: "Français" },
  de: { english: "German", own: "Deutsch" },
  pt: { english: "Portuguese", own: "Português" },
  it: { english: "Italian", own: "Italiano" },
  nl: { english: "Dutch", own: "Nederlands" },
  tr: { english: "Turkish", own: "Türkçe" },
  hi: { english: "Hindi", own: "हिन्दी" },
  bn: { english: "Bengali", own: "বাংলা" },
  ur: { english: "Urdu", own: "اردو" },
  ar: { english: "Arabic", own: "العربية" },
  he: { english: "Hebrew", own: "עברית" },
}
export const LANGUAGES = Object.keys(LANGUAGE_NAMES) as Language[]

/** ?lang= first, then what the browser asks for (an Accept-Language header), then the form's own language. */
export function pickLanguage(offered: { default: Language; others: Language[] }, wanted: string | null | undefined, accept: string | null | undefined): Language {
  const all = [offered.default, ...offered.others]
  const find = (tag: string | undefined) => all.find((l) => l === tag?.trim().toLowerCase().split("-")[0])
  const preferred = (accept ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.split(";q=")
      return { tag, q: q === undefined ? 1 : Number(q) || 0 }
    })
    .sort((a, b) => b.q - a.q)
  return find(wanted ?? undefined) ?? preferred.map((p) => find(p.tag)).find(Boolean) ?? offered.default
}
