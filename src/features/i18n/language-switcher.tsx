"use client"

import { GlobeIcon } from "lucide-react"
import type { FormDefinition, Language } from "@/features/forms/types"
import { useI18n } from "./context"
import { LANGUAGE_NAMES } from "./languages"

/** A native select: works with every keyboard, screen reader and phone. Languages use their own names. */
export function LanguageSwitcher({ languages, onChange }: { languages: FormDefinition["languages"]; onChange: (language: Language) => void }) {
  const { language, m } = useI18n()
  if (languages.others.length === 0) return null
  return (
    <div className="mb-4 flex justify-end">
      <label className="relative inline-flex items-center gap-1.5 rounded-lg border px-2 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring/50">
        <GlobeIcon className="size-4" aria-hidden />
        <span className="sr-only">{m.language}</span>
        <select value={language} onChange={(e) => onChange(e.target.value as Language)} className="cursor-pointer bg-transparent py-1.5 text-foreground outline-none [&>option]:bg-[var(--card)] [&>option]:text-[var(--foreground)]">
          {[languages.default, ...languages.others].map((l) => (
            <option key={l} value={l} lang={l}>
              {LANGUAGE_NAMES[l].own}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
