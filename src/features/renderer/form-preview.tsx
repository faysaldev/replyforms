"use client"

import { Suspense, useMemo, useState, useTransition } from "react"
import { FormCredit } from "@/components/app/logo"
import { FIELD_REGISTRY, fieldTitle } from "@/features/builder/fields/registry"
import type { FormDefinition, FormSettings, FormTheme, Language } from "@/features/forms/types"
import { FormLanguage } from "@/features/i18n/context"
import { LanguageSwitcher } from "@/features/i18n/language-switcher"
import { localizeDefinition, translator } from "@/features/i18n/localize"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { useAssetUrl } from "./assets"
import { FormRenderer } from "./form-renderer"
import { previewResult } from "./preview-result"

interface PreviewedForm {
  title: string
  description?: string | null
  settings: FormSettings
}

/** While building, a question without a text yet still says which one it is. (Publishing asks for the text.) */
function withNames(def: FormDefinition): FormDefinition {
  const nameless = Object.values(def.fields).filter((f) => FIELD_REGISTRY[f.type].input && !f.label.trim())
  if (nameless.length === 0) return def
  return { ...def, fields: { ...def.fields, ...Object.fromEntries(nameless.map((f) => [f.id, { ...f, label: fieldTitle(f) }])) } }
}

/**
 * A form exactly as respondents get it (theme, languages, logic, endings, quiz), without
 * saving anything. `theme` is what applies in the end (see effectiveTheme).
 */
export function FormPreview({ form, definition, theme, className }: { form: PreviewedForm; definition: FormDefinition; theme: FormTheme; className?: string }) {
  const logoUrl = useAssetUrl(theme.logoFileId)
  const [chosen, setLanguage] = useState<Language>(definition.languages.default)
  const [, startTransition] = useTransition()
  const { languages } = definition
  const language = languages.others.includes(chosen) ? chosen : languages.default
  const localized = useMemo(() => withNames(localizeDefinition(definition, language)), [definition, language])
  const t = translator(definition, language)

  return (
    <ThemedFormFrame
      theme={theme}
      logoUrl={logoUrl}
      customCss={theme.customCss}
      className={className}
      footer={
        theme.hideBranding ? null : (
          <div className="mt-6">
            <FormCredit />
          </div>
        )
      }
    >
      <Suspense>
        <FormLanguage language={language}>
          <LanguageSwitcher languages={languages} onChange={(next) => startTransition(() => setLanguage(next))} />
          <FormRenderer
            title={t("form.title", form.title)}
            description={form.description ? t("form.description", form.description) : null}
            definition={localized}
            layout={theme.layout}
            submitLabel={t("settings.submitLabel", form.settings.submitLabel ?? "")}
            nextLabel={t("settings.nextLabel", form.settings.nextLabel ?? "")}
            backLabel={t("settings.backLabel", form.settings.backLabel ?? "")}
            onSubmit={(answers) => previewResult(form, definition, answers, language)}
            preview
          />
        </FormLanguage>
      </Suspense>
    </ThemedFormFrame>
  )
}
