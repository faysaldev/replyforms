"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useCallback, useRef, useState, type ReactNode } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { useUnsavedGuard } from "@/components/app/unsaved-guard"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ApprovalTab } from "@/features/approvals/components/approval-tab"
import { useUpdateFormMeta, useUpdateFormSettings } from "@/features/forms/api"
import { FORM_TYPES } from "@/features/forms/types"
import en from "@/features/i18n/messages/en"
import { useMessages } from "@/features/i18n/use-messages"
import { isRedirectUrl } from "@/features/logic/validate"
import { handleFormError } from "@/lib/forms"
import { PaymentTab } from "@/features/payments/components/payment-tab"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"
import { useReportDirty, type TabId, type TabProps } from "./settings-tab"
import { EmailQuestionSelect, SettingSwitch } from "./setting-switch"
import { AccessTab } from "./form-access-tab"
import { DataTab } from "./form-data-tab"
import { SharingTab } from "./form-sharing-tab"
import { TokenTextarea, textTokens } from "./token-input"
import { TokenPicker } from "./token-picker"

const detailsSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  type: z.string(),
  description: z.string().max(2000),
})

const settingsSchema = z.object({
  submitLabel: z.string().trim().max(40),
  nextLabel: z.string().trim().max(40),
  backLabel: z.string().trim().max(40),
  thankYouTitle: z.string().trim().max(200),
  thankYouMessage: z.string().trim().max(2000),
  redirectUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((url) => !url || isRedirectUrl(url), "Use a full link starting with https://"),
  notifyOnSubmit: z.boolean(),
  savePartials: z.boolean(),
})

function DetailsTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormMeta(form.id)
  const details = useForm({
    resolver: zodResolver(detailsSchema),
    values: { title: form.title, type: form.type ?? "Other", description: form.description ?? "" },
  })
  useReportDirty("details", details.formState.isDirty, onDirty)
  const types = FORM_TYPES.includes(form.type ?? "") || !form.type ? FORM_TYPES : [form.type, ...FORM_TYPES]

  return (
    <form
      noValidate
      onSubmit={details.handleSubmit((v) =>
        update.mutate(
          { title: v.title, type: v.type, description: v.description.trim() || null },
          { onSuccess: () => (details.reset(v), toast.success("Details saved")), onError: (e) => handleFormError(e, details.setError, ["title", "type", "description"]) },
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

function ResponsesTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const def = useBuilder((st) => st.def)
  const tokens = textTokens(def, { atEnd: true })
  const buttons = useMessages(def.languages.default)
  const s = form.settings
  const settings = useForm({
    resolver: zodResolver(settingsSchema),
    values: {
      submitLabel: s.submitLabel ?? "",
      nextLabel: s.nextLabel ?? "",
      backLabel: s.backLabel ?? "",
      thankYouTitle: s.thankYouTitle ?? "",
      thankYouMessage: s.thankYouMessage ?? "",
      redirectUrl: s.redirectUrl ?? "",
      notifyOnSubmit: s.notifyOnSubmit ?? true,
      savePartials: s.savePartials ?? false,
    },
  })
  const title = useWatch({ control: settings.control, name: "thankYouTitle" })
  useReportDirty("responses", settings.formState.isDirty, onDirty)
  const opt = (v: string) => v.trim() || undefined

  return (
    <form
      noValidate
      onSubmit={settings.handleSubmit((v) =>
        update.mutate(
          {
            ...s,
            submitLabel: opt(v.submitLabel),
            nextLabel: opt(v.nextLabel),
            backLabel: opt(v.backLabel),
            thankYouTitle: opt(v.thankYouTitle),
            thankYouMessage: opt(v.thankYouMessage),
            redirectUrl: opt(v.redirectUrl),
            notifyOnSubmit: v.notifyOnSubmit,
            savePartials: v.savePartials,
          },
          {
            onSuccess: () => (settings.reset(v), toast.success("Settings saved. They apply to the live form right away.")),
            onError: (e) => handleFormError(e, settings.setError, ["submitLabel", "nextLabel", "backLabel", "thankYouTitle", "thankYouMessage", "redirectUrl"]),
          },
        ),
      )}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField control={settings.control} name="submitLabel" label="Submit button" placeholder={buttons?.submit} />
            <TextField control={settings.control} name="nextLabel" label="Next button" placeholder={buttons?.next} />
            <TextField control={settings.control} name="backLabel" label="Back button" placeholder={buttons?.back} />
          </div>
          <Controller
            control={settings.control}
            name="thankYouTitle"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="ty-title">Thank-you title</FieldLabel>
                <TokenTextarea
                  id="ty-title"
                  def={def}
                  tokens={tokens}
                  rows={1}
                  maxLength={200}
                  disabled={readOnly}
                  placeholder="Thanks for your response!"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              </Field>
            )}
          />
          <Controller
            control={settings.control}
            name="thankYouMessage"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="ty-message">Thank-you message</FieldLabel>
                <TokenTextarea
                  id="ty-message"
                  def={def}
                  tokens={tokens}
                  rows={3}
                  maxLength={2000}
                  disabled={readOnly}
                  placeholder="We'll be in touch within two working days."
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
                {!field.value.trim() && title.trim() && <FieldDescription>Left empty, people read “{en.recorded}” under your title.</FieldDescription>}
                {def.endings.length > 0 && <FieldDescription>Shown when none of your endings match (Logic → Endings).</FieldDescription>}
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
          <SettingSwitch
            control={settings.control}
            name="notifyOnSubmit"
            label="Email me about new responses"
            description="Sent to the form's creator with a summary. Sensitive answers are never included."
            disabled={readOnly}
          />
          <SettingSwitch
            control={settings.control}
            name="savePartials"
            label="Save unfinished responses"
            description="Answers are saved as people type and show under the Partial tab, so you can follow up on drop-offs."
            disabled={readOnly}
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
function EmailsTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const def = useBuilder((st) => st.def)
  const ar = form.settings.autoresponder
  const emailFields = def.pages
    .flatMap((p) => p.fieldIds)
    .map((id) => def.fields[id])
    .filter((f) => f?.type === "email")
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
  useReportDirty("emails", email.formState.isDirty, onDirty)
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
            onSuccess: () => (email.reset(v), toast.success(v.enabled ? "Confirmation email is on" : "Email settings saved")),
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
          <SettingSwitch
            control={email.control}
            name="enabled"
            label="Send a confirmation email"
            description="Respondents get an email right after submitting. Replies go to you."
            disabled={readOnly}
          />
          {enabled && (
            <>
              <EmailQuestionSelect control={email.control} name="emailFieldId" label="Send to the answer of" def={def} disabled={readOnly} />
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
                    {!readOnly && <TokenPicker def={def} onInsert={insertToken} />}
                    <FieldDescription>Click a question to insert its answer into the message.</FieldDescription>
                    {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                  </Field>
                )}
              />
              <SettingSwitch
                control={email.control}
                name="includeAnswers"
                label="Include a copy of their answers"
                description="Sensitive and hidden answers are left out."
                disabled={readOnly}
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

const TABS: { id: TabId; label: string; Panel: (props: TabProps) => ReactNode }[] = [
  { id: "details", label: "Details", Panel: DetailsTab },
  { id: "responses", label: "After submit", Panel: ResponsesTab },
  { id: "emails", label: "Emails", Panel: EmailsTab },
  { id: "access", label: "Access", Panel: AccessTab },
  { id: "approval", label: "Approval", Panel: ApprovalTab },
  { id: "payment", label: "Payment", Panel: PaymentTab },
  { id: "sharing", label: "Sharing", Panel: SharingTab },
  { id: "data", label: "Tracking & data", Panel: DataTab },
]
const CLEAN: Record<TabId, boolean> = { details: false, responses: false, emails: false, access: false, sharing: false, data: false, approval: false, payment: false }

/** ⚙ Form settings: details, what happens on submit, and the confirmation email. */
export function FormDetailsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [unsaved, setUnsaved] = useState(CLEAN)
  const onDirty = useCallback((tab: TabId, dirty: boolean) => setUnsaved((u) => (u[tab] === dirty ? u : { ...u, [tab]: dirty })), [])
  const { requestClose, prompt } = useUnsavedGuard(open && Object.values(unsaved).some(Boolean), () => {
    setUnsaved(CLEAN)
    onOpenChange(false)
  })

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Form settings</DialogTitle>
            <DialogDescription>Details, the thank-you screen, emails, who can respond, approval, payment, how the link looks, and tracking.</DialogDescription>
          </DialogHeader>
          <Tabs className="min-w-0" defaultValue="details">
            <TabsList className="w-full h-auto max-w-full flex-wrap justify-start gap-0.5 group-data-horizontal/tabs:h-auto *:h-7 *:flex-none">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id}>
                  {t.label}
                  {unsaved[t.id] && (
                    <span className="size-1.5 rounded-full bg-amber-500">
                      <span className="sr-only">(settings not saved yet)</span>
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* forceMount: switching tabs only hides them, so unsaved edits stay. */}
            {TABS.map(({ id, Panel }) => (
              <TabsContent key={id} value={id} forceMount className="mt-4 data-[state=inactive]:hidden">
                <Panel onDirty={onDirty} />
              </TabsContent>
            ))}
          </Tabs>
        </DialogContent>
      </Dialog>
      {prompt}
    </>
  )
}
