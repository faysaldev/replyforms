"use client"

import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { FormField, Language } from "@/features/forms/types"
import { useI18n } from "@/features/i18n/context"
import { localizeDefinition, translator } from "@/features/i18n/localize"
import { isEmptyAnswer } from "@/features/logic/engine"
import { FormRenderer, SubmitCancelled, toApiAnswers, type ThankYou } from "@/features/renderer/form-renderer"
import { SlotsContext, type SlotSource } from "@/features/renderer/slots-context"
import { UploadContext } from "@/features/renderer/upload-context"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { PublicForm } from "@/lib/api/server"
import { valuesFromLink } from "../prefill"
import { currentResumeToken, forgetResumeToken, takeResumeToken } from "../resume"
import { attemptIdFor, createProgressTracker, deviceId, endAttempt, sendEvent } from "../tracking"
import { createUploader } from "../upload"
import { trackResponse } from "../visit-tags"
import { EmailCodePanel, SaveForLater } from "./email-panels"
import { Turnstile } from "./turnstile"
import { VisitTracking } from "./visit-tracking"

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

interface PublicFormViewProps {
  form: PublicForm
  /** Proof that the password was entered, for forms that have one. */
  accessToken?: string
  language: Language
  onLanguage: (language: Language) => void
  /** The server refused the response for good; another screen takes over. */
  onStopped: (reason: "closed" | "already" | "locked") => void
  onSubmitted?: () => void
}

const answeredOnly = (answers: Record<string, unknown>) => Object.fromEntries(Object.entries(answers).filter(([, v]) => !isEmptyAnswer(v)))

/** Answers that only exist for this visit: files and signatures are never stored unfinished, and a time isn't kept free. */
const NOT_KEPT = new Set<FormField["type"]>(["file_upload", "signature", "appointment"])

/** The live form: renderer + uploads + bot protection + saving + submit. Used by /f and /embed. */
export function PublicFormView({ form, accessToken, language, onLanguage, onStopped, onSubmitted }: PublicFormViewProps) {
  const { m } = useI18n()
  const params = useSearchParams()
  const { hidden, visible: prefilled } = useMemo(() => valuesFromLink(form.schema, params), [form.schema, params])
  const localized = useMemo(() => localizeDefinition(form.schema, language), [form.schema, language])
  const t = translator(form.schema, language)
  const path = { params: { path: { slug: form.slug } } }
  const uploader = useMemo(() => createUploader(form.slug, accessToken), [form.slug, accessToken])
  const slots = useMemo<SlotSource>(
    () => ({
      scope: form.slug,
      load: (field, from, to) => unwrap(api.POST("/public/forms/{slug}/slots", { params: { path: { slug: form.slug } }, body: { fieldId: field.id, from, to, accessToken } })),
    }),
    [form.slug, accessToken],
  )
  const [token, setToken] = useState<string | null>(null)
  const honeypot = useRef<HTMLInputElement>(null)
  const startedAt = useRef(0)
  const visitorId = useRef("")
  const order = useMemo(
    () => form.schema.pages.flatMap((p) => p.fieldIds).filter((id) => !["heading", "text_block", "divider", "hidden"].includes(form.schema.fields[id]?.type ?? "")),
    [form.schema],
  )
  const [onAnswer, setOnAnswer] = useState<((fieldId: string) => void) | undefined>(undefined)
  useEffect(() => {
    startedAt.current = Date.now()
    visitorId.current = attemptIdFor(form.slug)
    sendEvent(form.slug, visitorId.current, { type: "view" })
    const track = createProgressTracker(form.slug, visitorId.current, order)
    setOnAnswer(() => track)
  }, [form.slug, order])

  const onPage = useCallback((pageId: string, ms: number) => sendEvent(form.slug, visitorId.current, { type: "page", pageId, ms }), [form.slug])

  const draftKey = `ff:draft:${form.slug}:v${form.version}`
  const storable = useCallback(
    (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).filter(([id]) => !NOT_KEPT.has(form.schema.fields[id]?.type ?? "hidden"))),
    [form.schema],
  )
  const latest = useRef<Record<string, unknown>>({})
  const [draftSaved, setDraftSaved] = useState(false)
  const timers = useRef<{ draft?: ReturnType<typeof setTimeout>; partial?: ReturnType<typeof setTimeout> }>({})
  useEffect(() => {
    const t = timers.current
    return () => {
      clearTimeout(t.draft)
      clearTimeout(t.partial)
    }
  }, [])

  /** Drafts stay in this browser; partial responses (if the owner enabled them) go to the server. */
  const onValuesChange = useCallback(
    (values: Record<string, unknown>) => {
      latest.current = values
      clearTimeout(timers.current.draft)
      timers.current.draft = setTimeout(() => {
        const kept = storable(values)
        const answered = Object.values(kept).some((v) => !isEmptyAnswer(v))
        try {
          if (answered) localStorage.setItem(draftKey, JSON.stringify(kept))
          else localStorage.removeItem(draftKey) // an untouched form has nothing to restore
          setDraftSaved(answered)
        } catch {
          /* storage full or blocked: drafts are a convenience */
        }
      }, 800)
      if (!form.settings.savePartials || !visitorId.current) return
      clearTimeout(timers.current.partial)
      timers.current.partial = setTimeout(() => {
        const answers = answeredOnly(toApiAnswers(form.schema, storable(values), hidden))
        if (Object.keys(answers).length === 0) return
        void api
          .POST("/public/forms/{slug}/partial", {
            params: { path: { slug: form.slug } },
            body: { visitorId: visitorId.current, answers, referrer: document.referrer || undefined, accessToken },
          })
          .catch(() => undefined)
      }, 4000)
    },
    [draftKey, form.schema, form.settings.savePartials, form.slug, hidden, storable, accessToken],
  )
  const loadLocalDraft = () => {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? "null") as Record<string, unknown> | null
      return draft && Object.values(draft).some((v) => !isEmptyAnswer(v)) ? draft : null
    } catch {
      return null
    }
  }
  const [linkExpired, setLinkExpired] = useState(false)
  /** A "continue later" link brings its own answers; otherwise this browser's draft. */
  const loadDraft = async () => {
    const token = takeResumeToken(form.slug)
    if (!token) return loadLocalDraft()
    try {
      const saved = await unwrap(api.POST("/public/forms/{slug}/resume/open", { ...path, body: { token, accessToken } }))
      const { languages } = form.schema
      const theirs = [languages.default, ...languages.others].find((l) => l === saved.language)
      if (theirs && theirs !== language) onLanguage(theirs)
      return saved.answers
    } catch {
      forgetResumeToken(form.slug)
      setLinkExpired(true)
      return loadLocalDraft()
    }
  }
  const clearDraft = useCallback(() => {
    clearTimeout(timers.current.draft)
    setDraftSaved(false)
    try {
      // Every version's draft: one left by an older version can't be restored, so it must not stay on the device.
      for (const key of Object.keys(localStorage)) if (key.startsWith(`ff:draft:${form.slug}:`)) localStorage.removeItem(key)
    } catch {
      /* ignore */
    }
  }, [form.slug])

  const challenge = form.requiresChallenge && TURNSTILE_SITE_KEY

  const saveForLater = async (email: string) => {
    await unwrap(
      api.POST("/public/forms/{slug}/resume", {
        ...path,
        body: { email, answers: answeredOnly(toApiAnswers(form.schema, storable(latest.current), hidden)), language, accessToken, resumeToken: currentResumeToken(form.slug) },
      }),
    )
  }
  const typedEmail = () => {
    const field = Object.values(form.schema.fields).find((f) => f.type === "email" && !isEmptyAnswer(latest.current[f.id]))
    return field ? String(latest.current[field.id]) : ""
  }

  /** The code step before submitting: submit() waits until it is confirmed or cancelled. */
  const [codeStep, setCodeStep] = useState<{ email: string; done: (token: string | null) => void } | null>(null)
  const verified = useRef<{ email: string; token: string } | null>(null)
  const sendCode = async (email: string) => void (await unwrap(api.POST("/public/forms/{slug}/verify-email", { ...path, body: { email, accessToken } })))
  const proveEmail = async (email: string): Promise<string> => {
    if (verified.current?.email === email) return verified.current.token
    await sendCode(email)
    const token = await new Promise<string | null>((done) => setCodeStep({ email, done }))
    setCodeStep(null)
    if (!token) throw new SubmitCancelled()
    verified.current = { email, token }
    return token
  }

  const send = async (answers: Record<string, unknown>) => {
    if (form.requiresChallenge && !token) throw new Error("Please complete the verification first.")
    const emailField = form.settings.verifyEmailFieldId
    const email = emailField ? String(answers[emailField] ?? "").trim() : ""
    const emailToken = email ? await proveEmail(email) : undefined
    return unwrap(
      api.POST("/public/forms/{slug}/submit", {
        ...path,
        body: {
          answers: toApiAnswers(form.schema, answers, hidden),
          startedAt: startedAt.current || undefined,
          website: honeypot.current?.value || undefined,
          turnstileToken: token ?? undefined,
          referrer: document.referrer || undefined,
          visitorId: visitorId.current || undefined,
          deviceId: deviceId(),
          resumeToken: currentResumeToken(form.slug),
          accessToken,
          emailToken,
          language,
        },
      }),
    )
  }

  const submit = async (answers: Record<string, unknown>): Promise<ThankYou> => {
    const receipt = await send(answers).catch((error: unknown) => {
      if (!(error instanceof ApiError)) throw error
      const reason =
        error.status === 410 ? "closed" : error.status === 401 ? "locked" : error.status === 409 && error.details.some((d) => d.path === "respondent") ? "already" : null
      if (reason) {
        onStopped(reason)
        throw new SubmitCancelled()
      }
      if (error.status === 429) throw new ApiError(429, error.code, m.tooMany)
      // The server's own messages are in English; answers it refused are shown on their questions.
      if (language !== "en" && error.fieldIssues.length === 0) throw new Error(m.genericError)
      throw error
    })
    clearTimeout(timers.current.partial)
    clearDraft()
    endAttempt(form.slug)
    forgetResumeToken(form.slug)
    onSubmitted?.()
    const counted = trackResponse(form.title)
    if (receipt.redirectUrl) {
      if (counted) await new Promise((done) => setTimeout(done, 400)) // leaving at once would cut the visit counters off
      // In an embed, take the whole page to the destination, not just the iframe.
      try {
        window.top!.location.href = receipt.redirectUrl
      } catch {
        window.location.href = receipt.redirectUrl
      }
    }
    return { title: receipt.thankYouTitle, message: receipt.thankYouMessage, quiz: receipt.quiz }
  }

  return (
    <SlotsContext value={slots}>
      <UploadContext.Provider value={uploader}>
        {linkExpired && (
          <p role="status" className="mb-6 rounded-lg bg-muted px-3 py-2 text-sm">
            {m.linkExpired}
          </p>
        )}
        <FormRenderer
          title={t("form.title", form.title)}
          description={form.description ? t("form.description", form.description) : null}
          definition={localized}
          layout={form.theme.layout}
          submitLabel={form.settings.submitLabel ? t("settings.submitLabel", form.settings.submitLabel) : null}
          onAnswer={onAnswer}
          onPage={onPage}
          extraAnswers={hidden}
          initialValues={prefilled}
          loadDraft={loadDraft}
          draftSaved={draftSaved}
          onDiscardDraft={clearDraft}
          onValuesChange={onValuesChange}
          onSubmit={submit}
          hideActions={codeStep !== null}
          afterActions={form.settings.allowResume && <SaveForLater suggestedEmail={typedEmail} onSave={saveForLater} />}
          beforeSubmit={
            <>
              {/* Honeypot: invisible to people and screen readers; bots fill every input. */}
              <div aria-hidden className="sr-only">
                <label>
                  Website
                  <input ref={honeypot} name="website" type="text" tabIndex={-1} autoComplete="off" />
                </label>
              </div>
              {challenge && <Turnstile siteKey={TURNSTILE_SITE_KEY!} onToken={setToken} />}
              {form.requiresChallenge && !TURNSTILE_SITE_KEY && (
                <p className="text-sm text-destructive">Verification is not configured for this site (NEXT_PUBLIC_TURNSTILE_SITE_KEY).</p>
              )}
              {codeStep && (
                <EmailCodePanel
                  email={codeStep.email}
                  onCancel={() => codeStep.done(null)}
                  onResend={() => sendCode(codeStep.email)}
                  onConfirm={async (code) => {
                    const { emailToken } = await unwrap(api.POST("/public/forms/{slug}/verify-email/confirm", { ...path, body: { email: codeStep.email, code } }))
                    codeStep.done(emailToken)
                  }}
                />
              )}
            </>
          }
        />
        <VisitTracking slug={form.slug} tracking={form.settings.tracking} />
      </UploadContext.Provider>
    </SlotsContext>
  )
}
