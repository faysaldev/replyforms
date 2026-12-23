"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { handleFormError } from "@/lib/forms"
import { workspacePath } from "@/lib/navigation"
import { useCreateWorkspace } from "../api"

const schema = z.object({ name: z.string().trim().min(1, "Name is required").max(100) })

export function CreateWorkspaceForm({ onCreated }: { onCreated?: () => void }) {
  const router = useRouter()
  const create = useCreateWorkspace()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: "" } })

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ name }) =>
        create.mutate(name, {
          onSuccess: ({ workspace }) => {
            toast.success(`${workspace.name} created`)
            onCreated?.()
            router.push(workspacePath(workspace.slug))
          },
          onError: (error) => handleFormError(error, form.setError, ["name"]),
        }),
      )}
    >
      <FieldGroup>
        <TextField control={form.control} name="name" label="Workspace name" placeholder="Acme Foundation" autoFocus />
        <SubmitButton pending={create.isPending} className="w-full">
          Create workspace
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}

export function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create a workspace</DialogTitle>
          <DialogDescription>Workspaces keep forms, responses and contacts separate for each team or client.</DialogDescription>
        </DialogHeader>
        <CreateWorkspaceForm onCreated={() => onOpenChange(false)} />
        <DialogFooter className="sm:justify-start">
          <DialogClose asChild>
            <Button variant="ghost" size="sm">
              Cancel
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
