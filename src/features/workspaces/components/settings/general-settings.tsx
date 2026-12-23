"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { useReportUnsaved } from "@/components/app/unsaved-changes"
import { TextField } from "@/components/app/text-field"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { handleFormError } from "@/lib/forms"
import { workspacePath } from "@/lib/navigation"
import { useUpdateWorkspace } from "../../api"
import { useWorkspace } from "../../context"
import { DangerZone } from "./danger-zone"

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "Use 3–40 lowercase letters, numbers or hyphens"),
})

export function GeneralSettings() {
  const { workspace, can } = useWorkspace()
  const update = useUpdateWorkspace(workspace.id)
  const editable = can("ADMIN")
  const form = useForm({ resolver: zodResolver(schema), values: { name: workspace.name, slug: workspace.slug } })
  const slug = useWatch({ control: form.control, name: "slug" })

  useReportUnsaved(form.formState.isDirty)

  const onSubmit = form.handleSubmit((values) =>
    update.mutate(values, {
      onSuccess: ({ workspace: updated }) => {
        form.reset({ name: updated.name, slug: updated.slug })
        toast.success("Workspace updated")
        // The URL contains the slug: move to the new one without a reload.
        if (updated.slug !== workspace.slug) window.history.replaceState(null, "", workspacePath(updated.slug, "/settings"))
      },
      onError: (error) => handleFormError(error, form.setError, ["name", "slug"]),
    }),
  )

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <form onSubmit={onSubmit} noValidate>
          <CardHeader>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>
              {editable ? "Name and URL shown to your team." : "Only admins and owners can change these settings."}
            </CardDescription>
          </CardHeader>
          <CardContent className="py-6">
            <FieldGroup>
              <TextField control={form.control} name="name" label="Name" disabled={!editable} />
              <TextField
                control={form.control}
                name="slug"
                label="URL"
                disabled={!editable}
                description={`Your workspace lives at /w/${slug || workspace.slug}`}
              />
            </FieldGroup>
          </CardContent>
          {editable && (
            <CardFooter className="justify-end border-t">
              <SubmitButton pending={update.isPending} disabled={!form.formState.isDirty}>
                Save changes
              </SubmitButton>
            </CardFooter>
          )}
        </form>
      </Card>
      <DangerZone />
    </div>
  )
}
