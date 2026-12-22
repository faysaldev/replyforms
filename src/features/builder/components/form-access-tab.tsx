"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { KeyRoundIcon } from "lucide-react"
import { useState } from "react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useUpdateFormPassword, useUpdateFormSettings } from "@/features/forms/api"
import { errorMessage } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { useBuilderContext } from "../context"
import { useBuilder } from "../store"
import { useReportDirty, type TabProps } from "./settings-tab"
import { EmailQuestionSelect, SettingSwitch } from "./setting-switch"

const accessSchema = z
  .object({
    closeAt: z.string(),
    responseLimit: z.string().refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 1_000_000), "Enter a whole number of at least 1"),
    closedMessage: z.string().trim().max(500),
    onePerPerson: z.boolean(),
    verify: z.boolean(),
    emailFieldId: z.string(),
    allowResume: z.boolean(),
    offline: z.boolean(),
  })
  .refine((v) => !v.verify || v.emailFieldId, { path: ["emailFieldId"], message: "Choose the Email question to confirm" })

/** <input type="datetime-local"> speaks local time without a zone. */
const toLocal = (iso: string | undefined) => {
  if (!iso) return ""
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** Has its own button: the password is stored as a hash, so it can be replaced but never shown. */
function PasswordSetting({ onDirty }: { onDirty: (dirty: boolean) => void }) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormPassword(form.id)
  const [password, setPassword] = useState("")
  const change = (value: string) => {
    setPassword(value)
    onDirty(value !== "")
  }
  const save = (value: string | null) =>
    update.mutate(value, {
      onSuccess: () => {
        change("")
        toast.success(value ? "Password saved. Respondents need it from now on." : "Password removed. Anyone with the link can respond.")
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <form
      noValidate
      className="mb-6 border-b pb-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (password.trim().length >= 4) save(password)
      }}
    >
      <Field>
        <FieldLabel htmlFor="form-password-setting">Password</FieldLabel>
        <div className="flex gap-2">
          <Input
            id="form-password-setting"
            type="text"
            autoComplete="off"
            maxLength={200}
            disabled={readOnly}
            value={password}
            onChange={(e) => change(e.target.value)}
            placeholder={form.hasPassword ? "Type a new password to replace it" : "No password"}
          />
          {!readOnly && (
            <SubmitButton variant="outline" pending={update.isPending} disabled={password.trim().length < 4}>
              {form.hasPassword ? "Replace" : "Set"}
            </SubmitButton>
          )}
        </div>
        <FieldDescription>
          {form.hasPassword ? (
            <span className="flex flex-wrap items-center gap-x-2">
              <span className="inline-flex items-center gap-1 text-foreground">
                <KeyRoundIcon className="size-3.5" /> A password is set.
              </span>
              {!readOnly && (
                <Button type="button" variant="link" size="sm" className="h-auto p-0" disabled={update.isPending} onClick={() => save(null)}>
                  Remove it
                </Button>
              )}
            </span>
          ) : (
            "Optional, at least 4 characters. Share it with the people who should respond."
          )}
        </FieldDescription>
      </Field>
    </form>
  )
}

/** Who can respond, how often and until when. */
export function AccessTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const def = useBuilder((s) => s.def)
  const s = form.settings
  const access = useForm({
    resolver: zodResolver(accessSchema),
    values: {
      closeAt: toLocal(s.access.closeAt),
      responseLimit: s.access.responseLimit ? String(s.access.responseLimit) : "",
      closedMessage: s.access.closedMessage ?? "",
      onePerPerson: s.access.onePerPerson,
      verify: s.verifyEmail.enabled,
      emailFieldId: s.verifyEmail.emailFieldId ?? def.pages.flatMap((p) => p.fieldIds).find((id) => def.fields[id]?.type === "email") ?? "",
      allowResume: s.allowResume,
      offline: s.offline.enabled,
    },
  })
  const [passwordTyped, setPasswordTyped] = useState(false)
  useReportDirty("access", access.formState.isDirty || passwordTyped, onDirty)
  const [verify, onePerPerson, closeAt] = useWatch({ control: access.control, name: ["verify", "onePerPerson", "closeAt"] })

  return (
    <div>
      <PasswordSetting onDirty={setPasswordTyped} />
      <form
        noValidate
        onSubmit={access.handleSubmit((v) =>
          update.mutate(
            {
              ...s,
              access: {
                closeAt: v.closeAt ? new Date(v.closeAt).toISOString() : undefined,
                responseLimit: v.responseLimit ? Number(v.responseLimit) : undefined,
                closedMessage: v.closedMessage || undefined,
                onePerPerson: v.onePerPerson,
              },
              verifyEmail: { enabled: v.verify, emailFieldId: v.emailFieldId || undefined },
              allowResume: v.allowResume,
              offline: { enabled: v.offline },
            },
            {
              onSuccess: () => (access.reset(v), toast.success("Access settings saved. They apply right away.")),
              onError: (e) =>
                handleFormError(
                  e,
                  (name, err) => access.setError(String(name) === "verifyEmail.emailFieldId" ? "emailFieldId" : String(name) === "offline.enabled" ? "offline" : (String(name).replace("access.", "") as keyof typeof v), err),
                  ["access.closeAt", "access.responseLimit", "access.closedMessage", "verifyEmail.emailFieldId", "offline.enabled"],
                ),
            },
          ),
        )}
      >
        <fieldset disabled={readOnly}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField control={access.control} name="closeAt" type="datetime-local" label="Close on" description={closeAt ? "In your time zone." : "Empty = stays open."} />
              <TextField control={access.control} name="responseLimit" inputMode="numeric" label="Close after" placeholder="No limit" description="Number of responses." />
            </div>
            <TextField control={access.control} name="closedMessage" label="Message when closed" placeholder="This form is no longer accepting responses." maxLength={500} />
            <SettingSwitch
              control={access.control}
              name="onePerPerson"
              label="One response per person"
              description={
                onePerPerson && !verify
                  ? "Checked per browser. Also confirm email addresses to check per person."
                  : "People who already answered see a message instead of sending again."
              }
              disabled={readOnly}
            />
            <SettingSwitch
              control={access.control}
              name="verify"
              label="Confirm email addresses"
              description="Respondents enter a code we email them before their answers are sent."
              disabled={readOnly}
            />
            {verify && <EmailQuestionSelect control={access.control} name="emailFieldId" label="Email question to confirm" def={def} disabled={readOnly} />}
            <SettingSwitch
              control={access.control}
              name="allowResume"
              label="Save and continue later"
              description="Respondents can email themselves a private link that works on another device for 30 days."
              disabled={readOnly}
            />
            <SettingSwitch
              control={access.control}
              name="offline"
              label="Works without internet"
              description="People can install the form as an app and fill it in offline. Answers wait on their device and are sent when it is back online. Each person has to open the form once with internet."
              disabled={readOnly}
            />
            {!readOnly && (
              <SubmitButton pending={update.isPending} disabled={!access.formState.isDirty} className="w-full">
                Save access settings
              </SubmitButton>
            )}
          </FieldGroup>
        </fieldset>
      </form>
    </div>
  )
}
