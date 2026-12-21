"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateFormMeta } from "@/features/forms/api"
import { FORM_TYPES } from "@/features/forms/types"
import { handleFormError } from "@/lib/forms"
import { useBuilderContext } from "../context"

const schema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  type: z.string(),
  description: z.string().max(2000),
})

export function FormDetailsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormMeta(form.id)
  const details = useForm({
    resolver: zodResolver(schema),
    values: { title: form.title, type: form.type ?? "Other", description: form.description ?? "" },
  })
  const types = FORM_TYPES.includes(form.type ?? "") || !form.type ? FORM_TYPES : [form.type, ...FORM_TYPES]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Form details</DialogTitle>
          <DialogDescription>Shown at the top of the form and in your forms list.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={details.handleSubmit((values) =>
            update.mutate(
              { title: values.title, type: values.type, description: values.description.trim() || null },
              {
                onSuccess: () => {
                  toast.success("Details saved")
                  onOpenChange(false)
                },
                onError: (e) => handleFormError(e, details.setError, ["title", "type", "description"]),
              },
            ),
          )}
        >
          <fieldset disabled={readOnly}>
            <FieldGroup>
              <TextField control={details.control} name="title" label="Title" />
              <Controller
                control={details.control}
                name="type"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="details-type">Type</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                      <SelectTrigger id="details-type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {types.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              <Controller
                control={details.control}
                name="description"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="details-description">Description</FieldLabel>
                    <Textarea id="details-description" rows={3} maxLength={2000} {...field} />
                  </Field>
                )}
              />
              {!readOnly && (
                <SubmitButton pending={update.isPending} disabled={!details.formState.isDirty} className="w-full">
                  Save details
                </SubmitButton>
              )}
            </FieldGroup>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  )
}
