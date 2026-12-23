"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useState, useTransition } from "react"
import type { Language } from "@/features/forms/types"
import { FormLanguage } from "@/features/i18n/context"
import { LanguageSwitcher } from "@/features/i18n/language-switcher"
import { AssetsUrlContext } from "@/features/renderer/assets"
import type { PublicForm } from "@/lib/api/server"
import { TEST_PARAM } from "../test-link"
import { EmbedBridge, notifySubmitted } from "./embed-bridge"
import { AlreadyResponded, ClosedForm, LockedForm } from "./form-screens"
import { OfflineStatus } from "./offline-status"
import { PaymentReturn, type PaymentReturnInfo } from "./payment-screens"
import { PublicFormView } from "./public-form-view"
import { VisitTracking } from "./visit-tracking"

const unlockedKey = (slug: string) => `ff:unlocked:${slug}`

/** A password can't be checked without internet, so a form that works without remembers it was opened here. */
function rememberUnlocked(form: PublicForm, token: string) {
  try {
    localStorage.setItem(unlockedKey(form.slug), JSON.stringify({ form, token }))
  } catch {
    /* no room: the form asks again */
  }
}
function unlockedBefore(slug: string): { form: PublicForm; token: string } | null {
  try {
    return JSON.parse(localStorage.getItem(unlockedKey(slug)) ?? "null") as { form: PublicForm; token: string } | null
  } catch {
    return null
  }
}

interface LiveFormProps {
  form: PublicForm
  language: Language
  embedded?: boolean
  /** Shown on the customer's own domain, where their Tag Manager may run. */
  ownDomain?: boolean
}

/** Client entry for /f and /embed: which screen a respondent gets, in which language. */
export function LiveForm({ form: initial, language: initialLanguage, embedded = false, ownDomain = false }: LiveFormProps) {
  const [form, setForm] = useState(initial)
  const [accessToken, setAccessToken] = useState<string>()
  const [language, setLanguage] = useState(initialLanguage)
  const [, startTransition] = useTransition()
  const params = useSearchParams()
  const [paid, setPaid] = useState<PaymentReturnInfo | null>(() => {
    const [id, token] = [params.get("payment"), params.get("key")]
    return id && token ? { id, token } : null
  })
  /** Counts responses in this visit: each starts from an empty form. */
  const [round, setRound] = useState(0)
  const [kept, setKept] = useState(0)

  useEffect(() => {
    if (!initial.locked || !initial.settings.offline || navigator.onLine) return
    const before = unlockedBefore(initial.slug)
    if (!before) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows both
    setForm(before.form)
    setAccessToken(before.token)
  }, [initial])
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
    if (paid) {
      return (
        <PaymentReturn
          form={form}
          payment={paid}
          onEdit={() => {
            window.history.replaceState(null, "", window.location.pathname)
            setPaid(null)
          }}
        />
      )
    }
    if (!form.open || stopped === "closed") return <ClosedForm title={form.title} message={form.closedMessage} />
    if (stopped === "already") return <AlreadyResponded />
    if (form.locked) {
      return (
        <LockedForm
          form={form}
          onUnlocked={(unlocked, token) => {
            setForm(unlocked)
            setAccessToken(token)
            if (unlocked.settings.offline) rememberUnlocked(unlocked, token)
          }}
        />
      )
    }
    return <PublicFormView key={round} form={form} accessToken={accessToken} language={language} onLanguage={changeLanguage} onStopped={onStopped} onSubmitted={embedded ? () => notifySubmitted(form.slug) : undefined} onKept={() => setKept((k) => k + 1)} onAgain={() => setRound((r) => r + 1)} />
  }

  return (
    <AssetsUrlContext value={form.assetsUrl}>
      {embedded && <EmbedBridge slug={form.slug} />}
      <FormLanguage language={language}>
        <LanguageSwitcher languages={form.schema.languages} onChange={changeLanguage} />
        <OfflineStatus form={form} accessToken={accessToken} embedded={embedded} round={kept} />
        {screen()}
        {form.open && !params.has(TEST_PARAM) && <VisitTracking slug={form.slug} tracking={form.settings.tracking} ownDomain={ownDomain} />}
      </FormLanguage>
    </AssetsUrlContext>
  )
}
