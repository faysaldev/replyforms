"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { useWorkspace } from "@/features/workspaces/context"
import { handleFormError } from "@/lib/forms"
import { workspacePath } from "@/lib/navigation"
import { useSaveTemplate } from "../api"

const schema = z.object({ name: z.string().trim().min(1, "Give the template a name").max(200), description: z.string().trim().max(500) })

/** Copies a form's questions, logic, settings and design into the workspace's templates. */
export function SaveTemplateDialog({ form, open, onOpenChange }: { form: { id: string; title: string }; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { workspace } = useWorkspace()
  const router = useRouter()
  const save = useSaveTemplate(workspace.id)
  const values = useForm({ resolver: zodResolver(schema), values: { name: form.title, description: "" } })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Save as template</DialogTitle>
          <DialogDescription>Everyone in this workspace can start new forms from it. Responses are not included.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={values.handleSubmit((v) =>
            save.mutate(
              { formId: form.id, name: v.name, description: v.description || null },
              {
                onSuccess: () => {
                  onOpenChange(false)
                  toast.success("Template saved", { action: { label: "View templates", onClick: () => router.push(workspacePath(workspace.slug, "/templates")) } })
                },
                onError: (e) => handleFormError(e, values.setError, ["name", "description"]),
              },
            ),
          )}
        >
          <FieldGroup>
            <TextField control={values.control} name="name" label="Name" maxLength={200} />
            <TextField control={values.control} name="description" label="Description" maxLength={500} placeholder="What it's for (optional)" />
            <SubmitButton pending={save.isPending} className="w-full">
              Save template
            </SubmitButton>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}
