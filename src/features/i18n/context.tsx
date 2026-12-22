"use client"

import { Direction } from "radix-ui"
import { createContext, use, useContext, useMemo, type ReactNode } from "react"
import type { Language } from "@/features/forms/types"
import en, { type Messages } from "./messages/en"

export type { Messages }

/** Each language is its own chunk: respondents download only the one they read. */
const LOADERS: Record<Exclude<Language, "en">, () => Promise<{ default: Messages }>> = {
  es: () => import("./messages/es"),
  fr: () => import("./messages/fr"),
  de: () => import("./messages/de"),
  pt: () => import("./messages/pt"),
  it: () => import("./messages/it"),
  nl: () => import("./messages/nl"),
  tr: () => import("./messages/tr"),
  hi: () => import("./messages/hi"),
  bn: () => import("./messages/bn"),
  ur: () => import("./messages/ur"),
  ar: () => import("./messages/ar"),
  he: () => import("./messages/he"),
}
/** Kept, so use() gets the same promise on every render. A failed download falls back to English. */
const loaded = new Map<Language, Promise<Messages>>()

function load(language: Exclude<Language, "en">): Promise<Messages> {
  let promise = loaded.get(language)
  if (!promise) {
    promise = LOADERS[language]().then(
      (m) => m.default,
      () => {
        loaded.delete(language)
        return en
      },
    )
    loaded.set(language, promise)
  }
  return promise
}

/** The built-in texts of one language, outside a form. */
export const messagesOf = (language: Language): Promise<Messages> => (language === "en" ? Promise.resolve(en) : load(language))

/** Downloads the texts of these languages now, for a form that has to work without internet. */
export const preloadLanguages = (languages: Language[]) => Promise.all(languages.map((l) => (l === "en" ? undefined : load(l))))

const RTL = new Set<Language>(["ar", "he", "ur"])
export const directionOf = (language: Language) => (RTL.has(language) ? "rtl" : "ltr")

interface I18n {
  language: Language
  m: Messages
}
const I18nContext = createContext<I18n>({ language: "en", m: en })

/** Texts for buttons, hints and errors inside a form. English outside a <FormLanguage>. */
export const useI18n = () => useContext(I18nContext)

export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""))

/** Puts its children in a language: texts, `lang` and reading direction. Suspends while the texts load. */
export function FormLanguage({ language, children }: { language: Language; children: ReactNode }) {
  const m = language === "en" ? en : use(load(language))
  const value = useMemo(() => ({ language, m }), [language, m])
  const dir = directionOf(language)
  return (
    <I18nContext value={value}>
      <Direction.Provider dir={dir}>
        <div lang={language} dir={dir}>
          {children}
        </div>
      </Direction.Provider>
    </I18nContext>
  )
}
