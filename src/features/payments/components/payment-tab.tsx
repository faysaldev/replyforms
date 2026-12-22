"use client"

import { useForm, Controller, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBuilderContext } from "@/features/builder/context"
import { SettingSwitch } from "@/features/builder/components/setting-switch"
import { useReportDirty, type TabProps } from "@/features/builder/components/settings-tab"
import { CURRENCIES, fieldTitle } from "@/features/builder/fields/registry"
import { orderedFields } from "@/features/builder/lib/definition"
import { useBuilder } from "@/features/builder/store"
import { useUpdateFormSettings } from "@/features/forms/api"
import type { FormDefinition } from "@/features/forms/types"
import { useWorkspace } from "@/features/workspaces/context"
import { handleFormError } from "@/lib/forms"
import { useStripe } from "../api"

const FIXED = "fixed"

/** Questions and totals that come to an amount of money. */
const sourcesOf = (def: FormDefinition) => [
  ...orderedFields(def)
    .filter((f) => f.type === "product_list" || f.type === "currency")
    .map((f) => ({ id: f.id, label: fieldTitle(f, def), currency: f.currency ?? "USD" })),
  ...def.variables.filter((v) => v.currency).map((v) => ({ id: v.id, label: `${v.name} (calculated)`, currency: v.currency! })),
]

/** A one-time payment before the response counts. */
export function PaymentTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const { workspace, can } = useWorkspace()
  const update = useUpdateFormSettings(form.id)
  const def = useBuilder((s) => s.def)
  const stripe = useStripe(workspace.id, can("EDITOR"))
  const p = form.settings.payment
  const sources = sourcesOf(def)
  const payment = useForm({
    values: {
      enabled: p.enabled,
      from: p.source === "field" ? (p.fieldId ?? "") : FIXED,
      amount: p.amount ? String(p.amount) : "",
      currency: p.currency,
      description: p.description,
    },
  })
  useReportDirty("payment", payment.formState.isDirty, onDirty)
  const [enabled, from] = useWatch({ control: payment.control, name: ["enabled", "from"] })
  const source = sources.find((s) => s.id === from)

  return (
    <form
      noValidate
      onSubmit={payment.handleSubmit((v) => {
        const fixed = v.from === FIXED
        const amount = Number(v.amount.replace(",", "."))
        if (v.enabled && fixed && !(amount > 0)) return payment.setError("amount", { message: "Enter an amount, like 25 or 9.50" })
        update.mutate(
          {
            ...form.settings,
            payment: {
              enabled: v.enabled,
              source: fixed ? "fixed" : "field",
              amount: amount > 0 ? amount : undefined,
              currency: v.currency,
              fieldId: fixed ? undefined : v.from,
              description: v.description.trim(),
            },
          },
          {
            onSuccess: () => (payment.reset(v), toast.success(v.enabled ? "Respondents now pay before their response counts" : "Payment settings saved")),
            onError: (e) =>
              handleFormError(
                e,
                (name, err) =>
                  payment.setError(({ "payment.amount": "amount", "payment.fieldId": "from", "payment.description": "description" } as const)[String(name)] ?? "enabled", err),
                ["payment.amount", "payment.fieldId", "payment.description", "offline.enabled"],
              ),
          },
        )
      })}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <SettingSwitch
            control={payment.control}
            name="enabled"
            label="Ask for a payment"
            description="After submitting, respondents pay on a page of Stripe. The response counts, and emails and automations start, once it is paid."
            disabled={readOnly}
          />
          {enabled && stripe.data === null && (
            <Alert>
              <AlertDescription>
                Connect a Stripe account first, or nobody can send this form.{" "}
                {can("ADMIN") ? "You do that in the workspace settings, under Payments." : "Ask an admin of the workspace to do that."}
              </AlertDescription>
            </Alert>
          )}
          {enabled && stripe.data && !stripe.data.live && (
            <Alert>
              <AlertDescription>Stripe is in test mode: no real money moves. Pay with the card number 4242 4242 4242 4242.</AlertDescription>
            </Alert>
          )}
          {enabled && (
            <>
              <Controller
                control={payment.control}
                name="from"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid || undefined}>
                    <FieldLabel htmlFor="payment-from">Amount</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                      <SelectTrigger id="payment-from" className="w-full">
                        <SelectValue placeholder="Choose where the amount comes from" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={FIXED}>The same for everyone</SelectItem>
                        {sources.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            <span className="truncate">
                              {s.label} · {s.currency}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      {source
                        ? "Worked out from the answers. Nothing to pay when it comes to zero."
                        : "It can also come from a Product list, a Currency question or a calculated total with a currency (Logic → Calculations)."}
                    </FieldDescription>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              {from === FIXED && (
                <div className="grid grid-cols-[1fr_8rem] items-start gap-3">
                  <TextField control={payment.control} name="amount" label="To pay" inputMode="decimal" placeholder="25.00" />
                  <Controller
                    control={payment.control}
                    name="currency"
                    render={({ field }) => (
                      <Field>
                        <FieldLabel htmlFor="payment-currency">Currency</FieldLabel>
                        <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                          <SelectTrigger id="payment-currency" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[...new Set([...CURRENCIES, field.value])].map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                </div>
              )}
              <TextField
                control={payment.control}
                name="description"
                label="What it is for"
                maxLength={200}
                placeholder={form.title}
                description="Shown on the payment page and the receipt. Empty = the form's title."
              />
            </>
          )}
          {!readOnly && (
            <SubmitButton pending={update.isPending} disabled={!payment.formState.isDirty} className="w-full">
              Save payment settings
            </SubmitButton>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  )
}
