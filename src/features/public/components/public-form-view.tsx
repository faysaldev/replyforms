"use client"

import { LockIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { isEmptyAnswer } from "@/features/logic/engine"
import { FormRenderer, toApiAnswers, type ThankYou } from "@/features/renderer/form-renderer"
import { UploadContext } from "@/features/renderer/upload-context"
import { api, unwrap } from "@/lib/api/client"
import type { PublicForm } from "@/lib/api/server"
import { attemptIdFor, createProgressTracker, endAttempt, sendEvent } from "../tracking"
import { createUploader } from "../upload"
import { Turnstile } from "./turnstile"

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

/** Hidden fields are filled from the link: ?utm_source=newsletter → the hidden field named "utm_source". */
function useHiddenValues(form: PublicForm) {
  const params = useSearchParams()
  return useMemo(() => {
    const values: Record<string, string> = {}
    for (const field of Object.values(form.schema.fields)) {
      if (field.type !== "hidden") continue
      const value = params.get(field.label)
      if (value) values[field.id] = value.slice(0, 500)
    }
    return values
  }, [form.schema.fields, params])
}

export function ClosedForm({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <LockIcon className="size-8 text-muted-foreground" />
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">This form is no longer accepting responses.</p>
    </div>
  )
}

/** The live form: renderer + uploads + bot protection + submit. Used by /f and /embed. */
export function PublicFormView({ form, onSubmitted }: { form: PublicForm; onSubmitted?: () => void }) {
  const hidden = useHiddenValues(form)
  const uploader = useMemo(() => createUploader(form.slug), [form.slug])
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
    if (!form.open) return
    visitorId.current = attemptIdFor(form.slug)
    sendEvent(form.slug, visitorId.current, "view")
    const track = createProgressTracker(form.slug, visitorId.current, order)
    setOnAnswer(() => track)
  }, [form.slug, form.open, order])

  const draftKey = `ff:draft:${form.slug}:v${form.version}`
  const fileFields = useMemo(() => new Set(Object.values(form.schema.fields).filter((f) => f.type === "file_upload").map((f) => f.id)), [form.schema])
  const withoutFiles = useCallback((values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).filter(([id]) => !fileFields.has(id))), [fileFields])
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
      clearTimeout(timers.current.draft)
      timers.current.draft = setTimeout(() => {
        const kept = withoutFiles(values)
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
        const answers = Object.fromEntries(Object.entries(toApiAnswers(form.schema, withoutFiles(values), hidden)).filter(([, v]) => v !== "" && v !== undefined && !(Array.isArray(v) && v.length === 0)))
        if (Object.keys(answers).length === 0) return
        void api
          .POST("/public/forms/{slug}/partial", { params: { path: { slug: form.slug } }, body: { visitorId: visitorId.current, answers, referrer: document.referrer || undefined } })
          .catch(() => undefined)
      }, 4000)
    },
    [draftKey, form.schema, form.settings.savePartials, form.slug, hidden, withoutFiles],
  )
  const loadDraft = useCallback(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? "null") as Record<string, unknown> | null
      return draft && Object.values(draft).some((v) => !isEmptyAnswer(v)) ? draft : null
    } catch {
      return null
    }
  }, [draftKey])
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

  if (!form.open) return <ClosedForm title={form.title} />

  const challenge = form.requiresChallenge && TURNSTILE_SITE_KEY

  const submit = async (answers: Record<string, unknown>): Promise<ThankYou> => {
    if (form.requiresChallenge && !token) throw new Error("Please complete the verification first.")
    const receipt = await unwrap(
      api.POST("/public/forms/{slug}/submit", {
        params: { path: { slug: form.slug } },
        body: {
          answers: toApiAnswers(form.schema, answers, hidden),
          startedAt: startedAt.current || undefined,
          website: honeypot.current?.value || undefined,
          turnstileToken: token ?? undefined,
          referrer: document.referrer || undefined,
          visitorId: visitorId.current || undefined,
        },
      }),
    )
    clearTimeout(timers.current.partial)
    clearDraft()
    endAttempt(form.slug)
    onSubmitted?.()
    if (receipt.redirectUrl) {
      // In an embed, take the whole page to the destination, not just the iframe.
      try {
        window.top!.location.href = receipt.redirectUrl
      } catch {
        window.location.href = receipt.redirectUrl
      }
    }
    return { title: receipt.thankYouTitle, message: receipt.thankYouMessage }
  }

  return (
    <UploadContext.Provider value={uploader}>
      <FormRenderer
        title={form.title}
        description={form.description}
        definition={form.schema}
        submitLabel={form.settings.submitLabel}
        onAnswer={onAnswer}
        extraAnswers={hidden}
        loadDraft={loadDraft}
        draftSaved={draftSaved}
        onDiscardDraft={clearDraft}
        onValuesChange={onValuesChange}
        onSubmit={submit}
        beforeSubmit={
          <>
            {/* Honeypot: invisible to people and screen readers; bots fill every input. */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Website
                <input ref={honeypot} name="website" type="text" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            {challenge && <Turnstile siteKey={TURNSTILE_SITE_KEY!} onToken={setToken} />}
            {form.requiresChallenge && !TURNSTILE_SITE_KEY && (
              <p className="text-sm text-destructive">Verification is not configured for this site (NEXT_PUBLIC_TURNSTILE_SITE_KEY).</p>
            )}
          </>
        }
      />
    </UploadContext.Provider>
  )
}
