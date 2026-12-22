"use client"

import { CircleAlertIcon, ClockIcon, CreditCardIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { fill, useI18n } from "@/features/i18n/context"
import type { PaymentState } from "@/features/payments/api"
import { ThankYouScreen } from "@/features/renderer/thank-you-screen"
import { api, unwrap } from "@/lib/api/client"
import type { PublicForm } from "@/lib/api/server"
import { forgetDrafts } from "../drafts"
import { goTo } from "../leave"
import { forgetResumeToken } from "../resume"
import { endAttempt } from "../tracking"
import { trackResponse } from "../visit-tags"
import { Screen } from "./form-screens"

const useMoney = () => {
  const { language } = useI18n()
  return (amount: number, currency: string) => new Intl.NumberFormat(language, { style: "currency", currency }).format(amount)
}

/** Above the submit button: people should know about a payment before they press it. */
export function PaymentNote({ payment }: { payment: NonNullable<PublicForm["settings"]["payment"]> }) {
  const { m } = useI18n()
  const money = useMoney()
  return (
    <div className="flex items-start gap-3 rounded-lg border px-4 py-3 text-sm">
      <CreditCardIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        {payment.amount !== null && <p className="font-medium">{fill(m.payAmount, { amount: money(payment.amount, payment.currency) })}</p>}
        <p className="text-muted-foreground">{m.payNote}</p>
      </div>
    </div>
  )
}

/** While the card page opens. The link is for embeds, where a browser may not let us leave by ourselves. */
export function OpeningPayment({ url }: { url: string }) {
  const { m } = useI18n()
  return (
    <Screen icon={<CreditCardIcon className="size-8 text-muted-foreground" />} title={m.payTitle}>
      <p className="max-w-md text-muted-foreground">{m.payText}</p>
      <Button asChild className="rf-button mt-2">
        <a href={url} target="_top">
          {m.continueToPay}
        </a>
      </Button>
    </Screen>
  )
}

/** This page load is the way back from paying. */
export interface PaymentReturnInfo {
  id: string
  token: string
}

/** A payment counts once as a conversion, however often its page is reloaded. */
function countOnce(id: string, title: string) {
  try {
    if (sessionStorage.getItem(`ff:paid:${id}`)) return
    sessionStorage.setItem(`ff:paid:${id}`, "1")
  } catch {
    return
  }
  trackResponse(title)
}

/** Back from the card page: paid, not yet, or too late. */
export function PaymentReturn({ form, payment, onEdit }: { form: PublicForm; payment: PaymentReturnInfo; onEdit: () => void }) {
  const { m } = useI18n()
  const money = useMoney()
  const { slug, title } = form
  const { id, token } = payment
  const [state, setState] = useState<PaymentState | "failed" | null>(null)
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    unwrap(api.POST("/public/payments/{paymentId}/state", { params: { path: { paymentId: id } }, body: { token } })).then(
      ({ payment: next }) => {
        if (!current) return
        setState(next)
        if (next.status !== "paid" && next.status !== "processing") return
        forgetDrafts(slug)
        endAttempt(slug)
        forgetResumeToken(slug)
        if (next.status !== "paid") return
        countOnce(id, title)
        if (next.receipt?.redirectUrl) goTo(next.receipt.redirectUrl)
      },
      () => current && setState("failed"),
    )
    return () => {
      current = false
    }
  }, [id, token, slug, title, round])

  if (state === null)
    return (
      <div className="flex justify-center py-24" role="status">
        <Spinner className="size-6" /> <span className="sr-only">{m.payChecking}</span>
      </div>
    )
  const check = () => {
    setState(null)
    setRound((r) => r + 1)
  }
  if (state === "failed")
    return (
      <Screen icon={<CircleAlertIcon className="size-8 text-destructive" />} title={m.payCheckFailed}>
        <Button variant="outline" onClick={check}>
          {m.tryAgain}
        </Button>
      </Screen>
    )
  const amount = money(state.amount, state.currency)
  const edit = (
    <Button variant="outline" onClick={onEdit}>
      {m.editAnswers}
    </Button>
  )
  switch (state.status) {
    case "paid":
      return (
        <ThankYouScreen title={state.receipt?.thankYouTitle} message={state.receipt?.thankYouMessage} quiz={state.receipt?.quiz}>
          <p className="text-sm font-medium">{fill(m.paidAmount, { amount })}</p>
        </ThankYouScreen>
      )
    case "processing":
      return (
        <Screen icon={<ClockIcon className="size-8 text-muted-foreground" />} title={m.payProcessing}>
          <p className="max-w-md text-muted-foreground">{m.payProcessingText}</p>
        </Screen>
      )
    case "refunded":
      return (
        <Screen icon={<CreditCardIcon className="size-8 text-muted-foreground" />} title={m.payRefunded}>
          <p className="text-muted-foreground">{amount}</p>
        </Screen>
      )
    case "expired":
      return (
        <Screen icon={<ClockIcon className="size-8 text-muted-foreground" />} title={m.payExpired}>
          <p className="max-w-md text-muted-foreground">{m.payExpiredText}</p>
          {edit}
        </Screen>
      )
    case "pending":
      return (
        <Screen icon={<CreditCardIcon className="size-8 text-muted-foreground" />} title={m.payTitle}>
          <p className="max-w-md text-muted-foreground">{m.payText}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {edit}
            <Button
              className="rf-button"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                unwrap(api.POST("/public/payments/{paymentId}/checkout", { params: { path: { paymentId: id } }, body: { token } })).then(
                  ({ url }) => window.location.assign(url),
                  () => {
                    setBusy(false)
                    check() // closed or paid in the meantime
                  },
                )
              }}
            >
              {busy && <Spinner data-icon="inline-start" />} {fill(m.payNow, { amount })}
            </Button>
          </div>
        </Screen>
      )
  }
}
