"use client"

import { MailIcon } from "lucide-react"
import { useId, useState, type KeyboardEvent, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { fill, useI18n } from "@/features/i18n/context"
import { ApiError } from "@/lib/api/errors"

/**
 * Both panels sit inside the form's own <form>, so they can't be forms themselves: buttons
 * are type="button" and Enter is handled here instead of submitting the whole form.
 */
const onEnter = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter") return
  e.preventDefault()
  run()
}

function Panel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4">
      {children}
    </section>
  )
}

/** The 6-digit code that proves the respondent can read this email address. */
export function EmailCodePanel({ email, onConfirm, onResend, onCancel }: { email: string; onConfirm: (code: string) => Promise<void>; onResend: () => Promise<void>; onCancel: () => void }) {
  const { m } = useI18n()
  const id = useId()
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const run = async (action: () => Promise<void>) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0
      setError(status === 422 ? m.wrongCode : status === 429 ? m.tooMany : m.genericError)
    } finally {
      setPending(false)
    }
  }
  const confirm = () => {
    if (/^\d{6}$/.test(code)) void run(() => onConfirm(code))
    else setError(m.wrongCode)
  }
  const resend = () =>
    void run(async () => {
      await onResend()
      setCode("")
      setNotice(m.codeResent)
    })

  return (
    <Panel label={m.code}>
      <p className="text-sm break-words">{fill(m.codeSent, { email })}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {m.code}
        </label>
        <Input
          id={id}
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          dir="ltr"
          className="w-40 font-mono text-lg tracking-[0.3em]"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          onKeyDown={onEnter(confirm)}
          aria-invalid={error !== null || undefined}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="rf-button" onClick={confirm} disabled={pending}>
          {pending && <Spinner data-icon="inline-start" />}
          {m.confirm}
        </Button>
        <Button type="button" variant="outline" onClick={resend} disabled={pending}>
          {m.resend}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {m.cancel}
        </Button>
      </div>
    </Panel>
  )
}

/** "Save and continue later": opens in place and emails a private link. */
export function SaveForLater({ suggestedEmail, onSave }: { suggestedEmail: () => string; onSave: (email: string) => Promise<void> }) {
  const { m } = useI18n()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  if (!open) {
    return (
      <div className="-mt-3 flex flex-col items-start gap-2">
        {sentTo && (
          <p role="status" className="mt-3 w-full rounded-xl border bg-muted/40 p-4 text-sm break-words">
            {fill(m.linkSent, { email: sentTo })}
          </p>
        )}
        <button
          type="button"
          className="py-1 text-sm underline underline-offset-4"
          onClick={() => {
            setEmail(sentTo ?? suggestedEmail())
            setOpen(true)
          }}
        >
          {m.saveLater}
        </button>
      </div>
    )
  }
  const send = async () => {
    const to = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return setError(m.email)
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await onSave(to)
      setSentTo(to)
      setOpen(false)
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0
      setError(status === 422 ? m.email : status === 429 ? m.tooMany : m.genericError)
    } finally {
      setPending(false)
    }
  }
  return (
    <Panel label={m.saveLater}>
      <p className="text-sm text-muted-foreground">{m.saveLaterHelp}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {m.yourEmail}
        </label>
        <Input id={id} type="email" autoFocus autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={onEnter(() => void send())} aria-invalid={error !== null || undefined} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void send()} disabled={pending}>
          {pending ? <Spinner data-icon="inline-start" /> : <MailIcon data-icon="inline-start" />}
          {m.sendLink}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {m.cancel}
        </Button>
      </div>
    </Panel>
  )
}
