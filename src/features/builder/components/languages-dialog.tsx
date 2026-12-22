"use client"

import { LanguagesIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { FormDefinition, Language } from "@/features/forms/types"
import { directionOf } from "@/features/i18n/context"
import { LANGUAGES, LANGUAGE_NAMES } from "@/features/i18n/languages"
import { pipedIds, plainLabel } from "@/features/logic/piping"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { translatableTexts } from "../lib/translatable"
import { useBuilder, useBuilderStoreApi } from "../store"

/** An empty translation is removed, so the original text shows instead. */
function setText(def: FormDefinition, language: Language, key: string, text: string): FormDefinition {
  const texts = { ...def.translations[language] }
  if (text) texts[key] = text
  else delete texts[key]
  return { ...def, translations: { ...def.translations, [language]: texts } }
}

function removeLanguage(def: FormDefinition, language: Language): FormDefinition {
  const translations = { ...def.translations }
  delete translations[language]
  return { ...def, translations, languages: { ...def.languages, others: def.languages.others.filter((l) => l !== language) } }
}

/** Typed translations: the original text on one side, the translation on the other. */
export function LanguagesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const store = useBuilderStoreApi()
  const { form, readOnly } = useBuilderContext()
  const def = useBuilder((s) => s.def)
  const { languages, translations } = def
  const [picked, setPicked] = useState<Language | null>(null)
  const [onlyMissing, setOnlyMissing] = useState(false)
  /** Rows shown when "only missing" was switched on: a row must not vanish while being typed in. */
  const [missingKeys, setMissingKeys] = useState<ReadonlySet<string>>(new Set())

  const groups = useMemo(() => translatableTexts(form, def), [form, def])
  const all = groups.flatMap((g) => g.texts)
  const current = picked && languages.others.includes(picked) ? picked : (languages.others[0] ?? null)
  const missing = (language: Language) => all.filter((t) => !translations[language]?.[t.key]?.trim())
  const show = (language: Language, only: boolean) => {
    setPicked(language)
    setOnlyMissing(only)
    setMissingKeys(new Set(missing(language).map((t) => t.key)))
  }
  const available = LANGUAGES.filter((l) => l !== languages.default && !languages.others.includes(l))

  const setDefault = (next: Language) =>
    store.getState().apply((d) => ({ ...removeLanguage(d, next), languages: { default: next, others: d.languages.others.filter((l) => l !== next) } }))
  const add = (language: Language) => {
    store.getState().apply((d) => ({ ...d, languages: { ...d.languages, others: [...d.languages.others, language] } }))
    show(language, false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LanguagesIcon className="size-5" /> Languages
          </DialogTitle>
          <DialogDescription>
            Respondents see their own language when you offer it, and can switch at the top of the form. Buttons and error messages are translated for you; type the rest here.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="default-language" className="text-xs text-muted-foreground">
              The form is written in
            </Label>
            <Select value={languages.default} onValueChange={(l) => setDefault(l as Language)} disabled={readOnly}>
              <SelectTrigger id="default-language" size="sm" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((l) => (
                  <SelectItem key={l} value={l} disabled={languages.others.includes(l)}>
                    {LANGUAGE_NAMES[l].english}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!readOnly && available.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <PlusIcon data-icon="inline-start" /> Add language
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="max-h-72 min-w-56 overflow-y-auto">
                {available.map((l) => (
                  <DropdownMenuItem key={l} onSelect={() => add(l)}>
                    {LANGUAGE_NAMES[l].english} <span className="text-muted-foreground">{LANGUAGE_NAMES[l].own}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {current === null ? (
          <p className="py-10 text-center text-sm text-muted-foreground">This form has one language.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Translations">
              {languages.others.map((l) => {
                const left = missing(l).length
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={l === current}
                    onClick={() => show(l, false)}
                    className={cn("rounded-lg border px-3 py-1.5 text-start text-sm", l === current ? "border-primary bg-primary/5" : "hover:bg-muted")}
                  >
                    <span className="font-medium">{LANGUAGE_NAMES[l].english}</span>
                    <span className="ms-2 text-xs text-muted-foreground tabular-nums">{left === 0 ? "Complete" : `${left} left`}</span>
                  </button>
                )
              })}
            </div>
            <div className="flex items-center justify-between gap-3 border-t pt-3">
              <Label className="font-normal">
                <Switch checked={onlyMissing} onCheckedChange={(on) => show(current, on)} />
                Only what&apos;s missing
              </Label>
              {!readOnly && (
                <Button variant="ghost" size="sm" onClick={() => store.getState().apply((d) => removeLanguage(d, current))}>
                  <Trash2Icon data-icon="inline-start" /> Remove {LANGUAGE_NAMES[current].english}
                </Button>
              )}
            </div>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
              {groups.map((g) => {
                const texts = onlyMissing ? g.texts.filter((t) => missingKeys.has(t.key)) : g.texts
                if (texts.length === 0) return null
                return (
                  <section key={g.id} aria-label={g.name} className="mb-6">
                    <h3 className="mb-2 text-sm font-semibold">{g.name}</h3>
                    <ul className="flex flex-col gap-3">
                      {texts.map((t) => (
                        <li key={t.key} className="grid gap-1.5 [contain-intrinsic-size:auto_64px] [content-visibility:auto] sm:grid-cols-2 sm:gap-4">
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t.what}</p>
                            <p className="text-sm break-words whitespace-pre-line">{t.text}</p>
                            {pipedIds(t.text).length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                Reads: {plainLabel(def, t.text)}. Keep the {"{{…}}"} part as it is.
                              </p>
                            )}
                          </div>
                          <Textarea
                            aria-label={`${LANGUAGE_NAMES[current].english}: ${t.text}`}
                            lang={current}
                            dir={directionOf(current)}
                            rows={t.text.length > 80 || t.text.includes("\n") ? 3 : 1}
                            className="min-h-9"
                            maxLength={5000}
                            disabled={readOnly}
                            value={translations[current]?.[t.key] ?? ""}
                            onChange={(e) => store.getState().apply((d) => setText(d, current, t.key, e.target.value), { coalesceKey: `i18n.${current}.${t.key}` })}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
              {onlyMissing && missingKeys.size === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Everything is translated.</p>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
