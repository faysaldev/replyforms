"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateFormMeta, useUpdateFormSettings } from "@/features/forms/api"
import { FORM_TYPES } from "@/features/forms/types"
import { handleFormError } from "@/lib/forms"
import { useBuilderContext } from "../context"

const detailsSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  type: z.string(),
  description: z.string().max(2000),
})

const settingsSchema = z.object({
  submitLabel: z.string().trim().max(40),
  thankYouTitle: z.string().trim().max(200),
  thankYouMessage: z.string().trim().max(2000),
  redirectUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "Use a full link starting with https://" }).max(2000)]),
  notifyOnSubmit: z.boolean(),
})

function DetailsTab() {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormMeta(form.id)
  const details = useForm({
    resolver: zodResolver(detailsSchema),
    values: { title: form.title, type: form.type ?? "Other", description: form.description ?? "" },
  })
  const types = FORM_TYPES.includes(form.type ?? "") || !form.type ? FORM_TYPES : [form.type, ...FORM_TYPES]

  return (
    <form
      noValidate
      onSubmit={details.handleSubmit((v) =>
        update.mutate(
          { title: v.title, type: v.type, description: v.description.trim() || null },
          { onSuccess: () => toast.success("Details saved"), onError: (e) => handleFormError(e, details.setError, ["title", "type", "description"]) },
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
  )
}

function ResponsesTab() {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const s = form.settings
  const settings = useForm({
    resolver: zodResolver(settingsSchema),
    values: {
      submitLabel: s.submitLabel ?? "",
      thankYouTitle: s.thankYouTitle ?? "",
      thankYouMessage: s.thankYouMessage ?? "",
      redirectUrl: s.redirectUrl ?? "",
      notifyOnSubmit: s.notifyOnSubmit ?? true,
    },
  })
  const opt = (v: string) => v.trim() || undefined

  return (
    <form
      noValidate
      onSubmit={settings.handleSubmit((v) =>
        update.mutate(
          { submitLabel: opt(v.submitLabel), thankYouTitle: opt(v.thankYouTitle), thankYouMessage: opt(v.thankYouMessage), redirectUrl: opt(v.redirectUrl), notifyOnSubmit: v.notifyOnSubmit },
          {
            onSuccess: () => toast.success("Settings saved. They apply to the live form right away."),
            onError: (e) => handleFormError(e, settings.setError, ["submitLabel", "thankYouTitle", "thankYouMessage", "redirectUrl"]),
          },
        ),
      )}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <TextField control={settings.control} name="submitLabel" label="Submit button text" placeholder="Submit" />
          <TextField control={settings.control} name="thankYouTitle" label="Thank-you title" placeholder="Thanks for your response!" />
          <Controller
            control={settings.control}
            name="thankYouMessage"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="ty-message">Thank-you message</FieldLabel>
                <Textarea id="ty-message" rows={3} maxLength={2000} placeholder="We'll be in touch within two working days." {...field} />
              </Field>
            )}
          />
          <TextField
            control={settings.control}
            name="redirectUrl"
            label="Redirect after submit"
            type="url"
            placeholder="https://example.com/thanks"
            description="Optional. Respondents go here instead of seeing the thank-you screen."
          />
          <Controller
            control={settings.control}
            name="notifyOnSubmit"
            render={({ field }) => (
              <Field orientation="horizontal" className="items-start justify-between">
                <div>
                  <FieldLabel htmlFor="notify">Email me about new responses</FieldLabel>
                  <FieldDescription>Sent to the form&apos;s creator with a summary. Sensitive answers are never included.</FieldDescription>
                </div>
                <Switch id="notify" checked={field.value} onCheckedChange={field.onChange} disabled={readOnly} />
              </Field>
            )}
          />
          {!readOnly && (
            <SubmitButton pending={update.isPending} disabled={!settings.formState.isDirty} className="w-full">
              Save settings
            </SubmitButton>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  )
}

/** ⚙ Form settings: details (title, type, description) and what happens on submit. */
export function FormDetailsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Form settings</DialogTitle>
          <DialogDescription>Details, the thank-you screen and notifications.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="details">
          <TabsList className="w-full">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="responses">After submit</TabsTrigger>
          </TabsList>
          <TabsContent value="details" className="mt-4">
            <DetailsTab />
          </TabsContent>
          <TabsContent value="responses" className="mt-4">
            <ResponsesTab />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
