"use client"

import { CreditCardIcon } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { SubmitButton } from "@/components/app/submit-button"
import { useReportUnsaved } from "@/components/app/unsaved-changes"
import { TextField } from "@/components/app/text-field"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspace } from "@/features/workspaces/context"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"
import { errorMessage } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { useConnectStripe, useDisconnectStripe, useStripe } from "../api"

/** The workspace's own Stripe account: payments go straight to it. */
export function PaymentSettings() {
  const { workspace } = useWorkspace()
  const stripe = useStripe(workspace.id)
  const connect = useConnectStripe(workspace.id)
  const disconnect = useDisconnectStripe(workspace.id)
  const [confirming, setConfirming] = useState(false)
  const form = useForm({ defaultValues: { secretKey: "" } })
  const c = stripe.data
  useReportUnsaved(form.formState.isDirty)
  useResetOnHide(() => form.reset())

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payments</CardTitle>
        <CardDescription>
          Take payments in your forms with your own Stripe account. The money goes straight to you. Stripe keeps a share of each payment; ReplyForms takes nothing.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {stripe.isError ? (
          <p className="text-sm text-destructive">{errorMessage(stripe.error)}</p>
        ) : stripe.isPending ? (
          <Skeleton className="h-24" />
        ) : (
          <>
            {c && (
              <div className="flex flex-wrap items-start gap-3 rounded-xl border p-4 text-sm">
                <CreditCardIcon className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {c.account ?? "Stripe"} <Badge variant={c.live ? "secondary" : "outline"}>{c.live ? "Real payments" : "Test mode: no real money"}</Badge>
                  </p>
                  <p className="text-muted-foreground">
                    Key ending in {c.keyEnd}. {c.webhook ? "Payments show up at once." : "Payments show up within about five minutes."}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                  Disconnect
                </Button>
              </div>
            )}
            <form
              noValidate
              onSubmit={form.handleSubmit(({ secretKey }) =>
                connect.mutate(secretKey, {
                  onSuccess: () => (form.reset(), toast.success("Stripe is connected")),
                  onError: (e) => handleFormError(e, form.setError, ["secretKey"]),
                }),
              )}
            >
              <FieldGroup>
                <TextField
                  control={form.control}
                  name="secretKey"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  label={c ? "Replace the key" : "Secret key"}
                  placeholder="sk_test_…"
                  description="In Stripe: Developers → API keys. Start with a test key (sk_test_) to try it without real money. It is stored encrypted and never shown again. A restricted key (rk_) works too, with write access to Checkout Sessions and Webhook Endpoints."
                />
                <SubmitButton className="self-start" pending={connect.isPending}>
                  {c ? "Replace key" : "Connect Stripe"}
                </SubmitButton>
              </FieldGroup>
            </form>
            <p className="text-sm text-muted-foreground">Then open a form&apos;s settings and turn on Payment.</p>
          </>
        )}
      </CardContent>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Disconnect Stripe?"
        description="Forms that take payments can't be sent until you connect again or turn their payment off. Payments you already have stay in Stripe."
        action="Disconnect"
        pending={disconnect.isPending}
        onConfirm={() =>
          disconnect.mutate(undefined, { onSuccess: () => (setConfirming(false), toast.success("Stripe disconnected")), onError: (e) => toast.error(errorMessage(e)) })
        }
      />
    </Card>
  )
}
