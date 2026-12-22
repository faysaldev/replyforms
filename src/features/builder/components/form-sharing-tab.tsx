"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { useUpdateFormSettings } from "@/features/forms/api"
import { ImageUpload } from "@/features/forms/components/image-upload"
import { AssetImage } from "@/features/renderer/assets"
import { handleFormError } from "@/lib/forms"
import { useBuilderContext } from "../context"
import { useReportDirty, type TabProps } from "./settings-tab"
import { SettingSwitch } from "./setting-switch"

const sharingSchema = z.object({
  title: z.string().trim().max(200),
  description: z.string().trim().max(500),
  imageFileId: z.string().nullable(),
  noIndex: z.boolean(),
})

/** How the link looks in chats and social posts, and whether search engines may list it. */
export function SharingTab({ onDirty }: TabProps) {
  const { form, readOnly } = useBuilderContext()
  const update = useUpdateFormSettings(form.id)
  const { share } = form.settings
  const sharing = useForm({
    resolver: zodResolver(sharingSchema),
    values: { title: share.title ?? "", description: share.description ?? "", imageFileId: share.imageFileId, noIndex: share.noIndex },
  })
  useReportDirty("sharing", sharing.formState.isDirty, onDirty)
  const [title, description, imageFileId] = useWatch({ control: sharing.control, name: ["title", "description", "imageFileId"] })

  return (
    <form
      noValidate
      onSubmit={sharing.handleSubmit((v) =>
        update.mutate(
          { ...form.settings, share: { title: v.title || undefined, description: v.description || undefined, imageFileId: v.imageFileId, noIndex: v.noIndex } },
          {
            onSuccess: () => (sharing.reset(v), toast.success("Sharing settings saved. Apps may show the old preview for a while.")),
            onError: (e) => handleFormError(e, (name, err) => sharing.setError(String(name).replace("share.", "") as keyof typeof v, err), ["share.title", "share.description"]),
          },
        ),
      )}
    >
      <fieldset disabled={readOnly}>
        <FieldGroup>
          <figure className="overflow-hidden rounded-xl border" aria-label="Link preview">
            {imageFileId ? (
              <AssetImage fileId={imageFileId} className="aspect-[1200/630] w-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- the same file social apps fetch
              <img src="/brand/social.png" alt="" className="aspect-[1200/630] w-full object-cover" />
            )}
            <figcaption className="border-t bg-muted/40 px-3 py-2">
              <p className="truncate text-sm font-medium">{title.trim() || form.title}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{description.trim() || form.description || `Fill in “${form.title}”.`}</p>
            </figcaption>
          </figure>
          <TextField control={sharing.control} name="title" label="Preview title" placeholder={form.title} maxLength={200} />
          <TextField control={sharing.control} name="description" label="Preview description" placeholder={form.description ?? "The form's description"} maxLength={500} />
          <Controller
            control={sharing.control}
            name="imageFileId"
            render={({ field }) => (
              <Field>
                <FieldLabel>Preview image (1200 × 630 works best)</FieldLabel>
                <ImageUpload workspaceId={form.workspaceId} fileId={field.value} onChange={field.onChange} label="preview image" disabled={readOnly} previewClassName="hidden" />
              </Field>
            )}
          />
          <SettingSwitch
            control={sharing.control}
            name="noIndex"
            label="Hide from search engines"
            description="Asks Google and others not to list this form. People with the link can still open it."
            disabled={readOnly}
          />
          {!readOnly && (
            <SubmitButton pending={update.isPending} disabled={!sharing.formState.isDirty} className="w-full">
              Save sharing settings
            </SubmitButton>
          )}
        </FieldGroup>
      </fieldset>
    </form>
  )
}
