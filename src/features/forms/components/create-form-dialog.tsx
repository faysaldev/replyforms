"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useWorkspace } from "@/features/workspaces/context"
import { handleFormError } from "@/lib/forms"
import { workspacePath } from "@/lib/navigation"
import { useCreateForm } from "../api"
import { FORM_TYPES } from "../types"

const schema = z.object({ title: z.string().trim().min(1, "Give your form a name").max(200), type: z.string() })

export function CreateFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { workspace } = useWorkspace()
  const router = useRouter()
  const create = useCreateForm(workspace.id)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { title: "", type: "Survey" } })

  const onSubmit = form.handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: ({ form: created }) => {
        onOpenChange(false)
        router.push(workspacePath(workspace.slug, `/forms/${created.id}/edit`))
      },
      onError: (error) => handleFormError(error, form.setError, ["title", "type"]),
    }),
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon data-icon="inline-start" />
          New form
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create a form</DialogTitle>
          <DialogDescription>You can change the name and type at any time.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup>
            <TextField control={form.control} name="title" label="Form name" placeholder="College intake form" autoFocus />
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="form-type">Type</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="form-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FORM_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />
            <SubmitButton pending={create.isPending} className="w-full">
              Create and open builder
            </SubmitButton>
            <Button variant="link" size="sm" className="h-auto p-0" asChild>
              <Link href={workspacePath(workspace.slug, "/templates")}>Or start from a template</Link>
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}
