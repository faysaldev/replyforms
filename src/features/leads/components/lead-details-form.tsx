"use client"

import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { handleFormError } from "@/lib/forms"

export type LeadDetails = Record<"name" | "email" | "phone" | "company", string>
const FIELDS = ["name", "email", "phone", "company"] as const

/** Name, email, phone and company, for a new contact and for changing one. The server checks them. */
export function LeadDetailsForm({
  initial,
  action,
  pending,
  onSave,
  onCancel,
}: {
  initial?: Partial<Record<keyof LeadDetails, string | null>>
  action: string
  pending: boolean
  onSave: (details: LeadDetails, onError: (e: unknown) => void) => void
  onCancel?: () => void
}) {
  const form = useForm<LeadDetails>({ defaultValues: { name: initial?.name ?? "", email: initial?.email ?? "", phone: initial?.phone ?? "", company: initial?.company ?? "" } })
  return (
    <form noValidate onSubmit={form.handleSubmit((values) => onSave(values, (e) => handleFormError(e, form.setError, [...FIELDS])))}>
      <FieldGroup className="gap-4">
        <TextField control={form.control} name="name" label="Name" maxLength={200} autoComplete="off" />
        <TextField control={form.control} name="email" label="Email" type="email" maxLength={320} autoComplete="off" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="phone" label="Phone" type="tel" maxLength={60} autoComplete="off" />
          <TextField control={form.control} name="company" label="Company" maxLength={200} autoComplete="off" />
        </div>
        <div className="flex justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <SubmitButton pending={pending}>{action}</SubmitButton>
        </div>
      </FieldGroup>
    </form>
  )
}

/** Empty boxes are stored as "unknown". */
export const cleaned = (d: LeadDetails) => Object.fromEntries(FIELDS.map((k) => [k, d[k].trim() || null])) as Record<keyof LeadDetails, string | null>
