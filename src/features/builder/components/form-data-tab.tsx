"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { FieldGroup } from "@/components/ui/field"
import { useUpdateFormSettings } from "@/features/forms/api"
import { handleFormError } from "@/lib/forms"
import { useBuilderContext } from "../context"
import { SettingSwitch } from "./setting-switch"
import { useReportDirty, type TabProps } from "./settings-tab"

const schema = z.object({
  googleAnalyticsId: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^G-[A-Z0-9]{4,20}$/.test(v), "Paste the measurement ID, like G-AB12CD34EF"),
  metaPixelId: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{8,20}$/.test(v), "Paste the pixel ID: numbers only"),
  googleTagManagerId: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^GTM-[A-Z0-9]{4,12}$/.test(v), "Paste the container ID, like GTM-AB12CD3"),
  askConsent: z.boolean(),
  retentionDays: z.string().refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 3650), "Enter 1 to 3,650 days"),
})

/** Visitor tracking by other services, and how long responses are kept. */
export function DataTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const s = form.settings
  const data = useForm({
    resolver: zodResolver(schema),
    values: {
      googleAnalyticsId: s.tracking.googleAnalyticsId ?? "",
      metaPixelId: s.tracking.metaPixelId ?? "",
      googleTagManagerId: s.tracking.googleTagManagerId ?? "",
      askConsent: s.tracking.askConsent,
      retentionDays: s.retentionDays ? String(s.retentionDays) : "",
    },
  })
  useReportDirty("data", data.formState.isDirty, onDirty)
  const [analytics, pixel, manager, days] = useWatch({ control: data.control, name: ["googleAnalyticsId", "metaPixelId", "googleTagManagerId", "retentionDays"] })

  return (
    <form
      noValidate
      onSubmit={data.handleSubmit((v) =>
        update.mutate(
          {
            ...s,
            tracking: { googleAnalyticsId: v.googleAnalyticsId || undefined, metaPixelId: v.metaPixelId || undefined, googleTagManagerId: v.googleTagManagerId || undefined, askConsent: v.askConsent },
            retentionDays: v.retentionDays ? Number(v.retentionDays) : undefined,
          },
          {
            onSuccess: () => (data.reset(v), toast.success("Settings saved. They apply right away.")),
            onError: (e) =>
              handleFormError(e, (name, err) => data.setError(String(name).replace("tracking.", "") as keyof typeof v, err), [
                "tracking.googleAnalyticsId",
                "tracking.metaPixelId",
                "tracking.googleTagManagerId",
                "retentionDays",
              ]),
          },
        ),
      )}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <TextField
            control={data.control}
            name="googleAnalyticsId"
            label="Google Analytics"
            placeholder="G-AB12CD34EF"
            spellCheck={false}
            description="Counts visits, and a “generate_lead” event for each response. Answers are never sent."
          />
          <TextField
            control={data.control}
            name="metaPixelId"
            label="Meta Pixel"
            placeholder="123456789012345"
            inputMode="numeric"
            description="Counts visits, and a “Lead” event for each response. Meta also sees the form's address, so don't use it with links that fill in answers."
          />
          <TextField
            control={data.control}
            name="googleTagManagerId"
            label="Google Tag Manager"
            placeholder="GTM-AB12CD3"
            spellCheck={false}
            description="Only runs where the form is shown on your own domain (workspace settings, Domains), because a container can hold any script. It gets a “form_submitted” event for each response."
          />
          {(analytics || pixel || manager) && (
            <SettingSwitch
              control={data.control}
              name="askConsent"
              label="Ask visitors first"
              description="Nothing is loaded until they allow it. Required in the EU and UK."
              disabled={readOnly}
            />
          )}
          <TextField
            control={data.control}
            name="retentionDays"
            label="Delete responses after (days)"
            inputMode="numeric"
            placeholder="Keep them"
            description={
              /^\d+$/.test(days)
                ? "Older responses and their files are deleted every night, for good. That includes the ones you already have."
                : "Empty = responses are kept until you delete them."
            }
          />
          {!readOnly && (
            <SubmitButton pending={update.isPending} disabled={!data.formState.isDirty} className="w-full">
              Save tracking and data settings
            </SubmitButton>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  )
}
