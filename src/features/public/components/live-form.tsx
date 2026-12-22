"use client"

import { useState, useTransition } from "react"
import type { Language } from "@/features/forms/types"
import { FormLanguage } from "@/features/i18n/context"
import { LanguageSwitcher } from "@/features/i18n/language-switcher"
import { AssetsUrlContext } from "@/features/renderer/assets"
import type { PublicForm } from "@/lib/api/server"
import { EmbedBridge, notifySubmitted } from "./embed-bridge"
import { AlreadyResponded, ClosedForm, LockedForm } from "./form-screens"
import { PublicFormView } from "./public-form-view"

/** Client entry for /f and /embed: which screen a respondent gets, in which language. */
export function LiveForm({ form: initial, language: initialLanguage, embedded = false }: { form: PublicForm; language: Language; embedded?: boolean }) {
  const [form, setForm] = useState(initial)
  const [accessToken, setAccessToken] = useState<string>()
  const [language, setLanguage] = useState(initialLanguage)
  const [, startTransition] = useTransition()
  /** Found out while submitting: closed in the meantime, or answered before. */
  const [stopped, setStopped] = useState<"closed" | "already" | null>(null)

  // A transition keeps the form on screen while the other language's texts load.
  const changeLanguage = (next: Language) => startTransition(() => setLanguage(next))
  const onStopped = (reason: "closed" | "already" | "locked") => {
    if (reason !== "locked") return setStopped(reason)
    setAccessToken(undefined) // the password was changed while they were filling in the form
    setForm((f) => ({ ...f, locked: true }))
  }

  const screen = () => {
    if (!form.open || stopped === "closed") return <ClosedForm title={form.title} message={form.closedMessage} />
    if (stopped === "already") return <AlreadyResponded />
    if (form.locked) {
      return (
        <LockedForm
          form={form}
          onUnlocked={(unlocked, token) => {
            setForm(unlocked)
            setAccessToken(token)
          }}
        />
      )
    }
    return <PublicFormView form={form} accessToken={accessToken} language={language} onLanguage={changeLanguage} onStopped={onStopped} onSubmitted={embedded ? () => notifySubmitted(form.slug) : undefined} />
  }

  return (
    <AssetsUrlContext value={form.assetsUrl}>
      {embedded && <EmbedBridge slug={form.slug} />}
      <FormLanguage language={language}>
        <LanguageSwitcher languages={form.schema.languages} onChange={changeLanguage} />
        {screen()}
      </FormLanguage>
    </AssetsUrlContext>
  )
}
