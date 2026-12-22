"use client"

import { CircleCheckIcon, LockIcon } from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/features/i18n/context"
import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { PublicForm } from "@/lib/api/server"

export function Screen({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      {icon}
      <h1 className="rf-title text-xl font-semibold break-words">{title}</h1>
      {children}
    </div>
  )
}

export function ClosedForm({ title, message }: { title: string; message?: string | null }) {
  const { m } = useI18n()
  return (
    <Screen icon={<LockIcon className="size-8 text-muted-foreground" />} title={title}>
      <p className="max-w-md break-words whitespace-pre-line text-muted-foreground">{message || m.closed}</p>
    </Screen>
  )
}

export function AlreadyResponded() {
  const { m } = useI18n()
  return (
    <Screen icon={<CircleCheckIcon className="size-8 text-emerald-600" />} title={m.already}>
      <p className="max-w-md text-muted-foreground">{m.alreadyHelp}</p>
    </Screen>
  )
}

/** Asks for the password and hands over the real form with the token that proves it. */
export function LockedForm({ form, onUnlocked }: { form: PublicForm; onUnlocked: (form: PublicForm, accessToken: string) => void }) {
  const { m } = useI18n()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const unlock = async (e: FormEvent) => {
    e.preventDefault()
    if (!password || pending) return
    setPending(true)
    setError(null)
    try {
      const { form: unlocked, accessToken } = await unwrap(api.POST("/public/forms/{slug}/unlock", { params: { path: { slug: form.slug } }, body: { password } }))
      onUnlocked(unlocked, accessToken)
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      setError(status === 422 ? m.wrongPassword : status === 429 ? m.tooMany : m.genericError)
    } finally {
      setPending(false)
    }
  }

  return (
    <Screen icon={<LockIcon className="size-8 text-muted-foreground" />} title={form.title}>
      <p className="text-muted-foreground">
        {m.passwordTitle}. {m.passwordHelp}
      </p>
      <form onSubmit={(e) => void unlock(e)} noValidate className="mt-2 flex w-full max-w-xs flex-col gap-2 text-start">
        <label htmlFor="form-password" className="text-sm font-medium">
          {m.password}
        </label>
        <Input id="form-password" type="password" autoComplete="off" maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={error !== null || undefined} aria-describedby={error ? "form-password-error" : undefined} />
        {error && (
          <p id="form-password-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="rf-button mt-1" disabled={pending || !password}>
          {pending && <Spinner data-icon="inline-start" />}
          {m.continue}
        </Button>
      </form>
    </Screen>
  )
}
