"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRef } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateFormMeta, useUpdateFormSettings } from "@/features/forms/api"
import { FORM_TYPES } from "@/features/forms/types"
import { handleFormError } from "@/lib/forms"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"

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
  savePartials: z.boolean(),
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
      savePartials: s.savePartials ?? false,
    },
  })
  const opt = (v: string) => v.trim() || undefined

  return (
    <form
      noValidate
      onSubmit={settings.handleSubmit((v) =>
        update.mutate(
          {
            ...s,
            submitLabel: opt(v.submitLabel),
            thankYouTitle: opt(v.thankYouTitle),
            thankYouMessage: opt(v.thankYouMessage),
            redirectUrl: opt(v.redirectUrl),
            notifyOnSubmit: v.notifyOnSubmit,
            savePartials: v.savePartials,
          },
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
          <Controller
            control={settings.control}
            name="savePartials"
            render={({ field }) => (
              <Field orientation="horizontal" className="items-start justify-between">
                <div>
                  <FieldLabel htmlFor="partials">Save unfinished responses</FieldLabel>
                  <FieldDescription>Answers are saved as people type and show under the Partial tab, so you can follow up on drop-offs.</FieldDescription>
                </div>
                <Switch id="partials" checked={field.value} onCheckedChange={field.onChange} disabled={readOnly} />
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

const emailSchema = z.object({
  enabled: z.boolean(),
  emailFieldId: z.string(),
  subject: z.string().trim().min(1, "Add a subject").max(200),
  message: z.string().trim().min(1, "Add a message").max(5000),
  includeAnswers: z.boolean(),
})

/** Confirmation email to the respondent (autoresponder). */
function EmailsTab() {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const def = useBuilder((st) => st.def)
  const ar = form.settings.autoresponder
  const emailFields = def.pages.flatMap((p) => p.fieldIds).map((id) => def.fields[id]).filter((f) => f?.type === "email")
  const tokenFields = def.pages
    .flatMap((p) => p.fieldIds)
    .map((id) => def.fields[id])
    .filter((f) => f && !f.sensitive && !["statement", "file_upload", "signature"].includes(f.type))
  const email = useForm({
    resolver: zodResolver(emailSchema),
    values: {
      enabled: ar.enabled,
      emailFieldId: ar.emailFieldId ?? emailFields[0]?.id ?? "",
      subject: ar.subject,
      message: ar.message,
      includeAnswers: ar.includeAnswers,
    },
  })
  const enabled = useWatch({ control: email.control, name: "enabled" })
  const messageRef = useRef<HTMLTextAreaElement | null>(null)

  const insertToken = (token: string) => {
    const el = messageRef.current
    const current = email.getValues("message")
    const at = el?.selectionStart ?? current.length
    const next = `${current.slice(0, at)}{{${token}}}${current.slice(el?.selectionEnd ?? at)}`
    email.setValue("message", next, { shouldDirty: true })
    requestAnimationFrame(() => {
      el?.focus()
      const pos = at + token.length + 4
      el?.setSelectionRange(pos, pos)
    })
  }

  return (
    <form
      noValidate
      onSubmit={email.handleSubmit((v) => {
        if (v.enabled && !v.emailFieldId) {
          email.setError("emailFieldId", { message: "Add an Email question to your form first" })
          return
        }
        update.mutate(
          { ...form.settings, autoresponder: { ...v, emailFieldId: v.emailFieldId || undefined } },
          {
            onSuccess: () => toast.success(v.enabled ? "Confirmation email is on" : "Email settings saved"),
            onError: (e) =>
              handleFormError(e, (name, err) => email.setError(String(name).replace("autoresponder.", "") as keyof typeof v, err), [
                "autoresponder.emailFieldId",
                "autoresponder.subject",
                "autoresponder.message",
              ]),
          },
        )
      })}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <Controller
            control={email.control}
            name="enabled"
            render={({ field }) => (
              <Field orientation="horizontal" className="items-start justify-between">
                <div>
                  <FieldLabel htmlFor="ar-enabled">Send a confirmation email</FieldLabel>
                  <FieldDescription>Respondents get an email right after submitting. Replies go to you.</FieldDescription>
                </div>
                <Switch id="ar-enabled" checked={field.value} onCheckedChange={field.onChange} disabled={readOnly} />
              </Field>
            )}
          />
          {enabled && (
            <>
              <Controller
                control={email.control}
                name="emailFieldId"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid || undefined}>
                    <FieldLabel htmlFor="ar-field">Send to the answer of</FieldLabel>
                    {emailFields.length ? (
                      <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                        <SelectTrigger id="ar-field" className="w-full" aria-invalid={fieldState.invalid || undefined}>
                          <SelectValue placeholder="Choose an Email question" />
                        </SelectTrigger>
                        <SelectContent>
                          {emailFields.map((f) => (
                            <SelectItem key={f!.id} value={f!.id}>
                              {f!.label || "Untitled email question"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <FieldDescription>Add an Email question to your form to use this.</FieldDescription>
                    )}
                    {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                  </Field>
                )}
              />
              <TextField control={email.control} name="subject" label="Subject" />
              <Controller
                control={email.control}
                name="message"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid || undefined}>
                    <FieldLabel htmlFor="ar-message">Message</FieldLabel>
                    <Textarea
                      id="ar-message"
                      rows={6}
                      maxLength={5000}
                      {...field}
                      ref={(el) => {
                        field.ref(el)
                        messageRef.current = el
                      }}
                      aria-invalid={fieldState.invalid || undefined}
                    />
                    <div className="flex flex-wrap gap-1" aria-label="Insert an answer">
                      <button type="button" className="rounded-full border px-2 py-0.5 text-xs hover:bg-muted" onClick={() => insertToken("form")}>
                        Form title
                      </button>
                      {tokenFields.slice(0, 12).map((f) => (
                        <button key={f!.id} type="button" className="max-w-40 truncate rounded-full border px-2 py-0.5 text-xs hover:bg-muted" onClick={() => insertToken(f!.id)}>
                          {f!.label || f!.type}
                        </button>
                      ))}
                    </div>
                    <FieldDescription>Click a chip to insert that answer into the message.</FieldDescription>
                    {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                  </Field>
                )}
              />
              <Controller
                control={email.control}
                name="includeAnswers"
                render={({ field }) => (
                  <Field orientation="horizontal" className="items-start justify-between">
                    <div>
                      <FieldLabel htmlFor="ar-answers">Include a copy of their answers</FieldLabel>
                      <FieldDescription>Sensitive and hidden answers are left out.</FieldDescription>
                    </div>
                    <Switch id="ar-answers" checked={field.value} onCheckedChange={field.onChange} disabled={readOnly} />
                  </Field>
                )}
              />
            </>
          )}
          {!readOnly && (
            <SubmitButton pending={update.isPending} disabled={!email.formState.isDirty} className="w-full">
              Save email settings
            </SubmitButton>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  )
}

/** ⚙ Form settings: details, what happens on submit, and the confirmation email. */
export function FormDetailsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Form settings</DialogTitle>
          <DialogDescription>Details, the thank-you screen, notifications and confirmation emails.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="details">
          <TabsList className="w-full">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="responses">After submit</TabsTrigger>
            <TabsTrigger value="emails">Emails</TabsTrigger>
          </TabsList>
          <TabsContent value="details" className="mt-4">
            <DetailsTab />
          </TabsContent>
          <TabsContent value="responses" className="mt-4">
            <ResponsesTab />
          </TabsContent>
          <TabsContent value="emails" className="mt-4">
            <EmailsTab />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
