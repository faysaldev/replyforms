"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { UserPlusIcon } from "lucide-react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { email } from "@/features/auth/schemas"
import { handleFormError } from "@/lib/forms"
import { useCreateInvite } from "../../api"
import { useWorkspace } from "../../context"
import { INVITABLE_ROLES, ROLE_DESCRIPTION, ROLE_LABEL, hasRole } from "../../roles"

const schema = z.object({ email, role: z.enum(["ADMIN", "EDITOR", "REVIEWER", "VIEWER"]) })

export function InviteDialog() {
  const { workspace } = useWorkspace()
  const [open, setOpen] = useState(false)
  const invite = useCreateInvite(workspace.id)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", role: "EDITOR" as const } })
  const roles = INVITABLE_ROLES.filter((r) => hasRole(workspace.role, r))

  const onSubmit = form.handleSubmit((values) =>
    invite.mutate(values, {
      onSuccess: () => {
        toast.success(`Invite sent to ${values.email}`)
        form.reset({ email: "", role: values.role })
        setOpen(false)
      },
      onError: (error) => handleFormError(error, form.setError, ["email", "role"]),
    }),
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlusIcon data-icon="inline-start" />
          Invite
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite to {workspace.name}</DialogTitle>
          <DialogDescription>They&apos;ll get an email with a link that works for 7 days.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup>
            <TextField control={form.control} name="email" label="Email" type="email" placeholder="teammate@company.com" autoFocus />
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="invite-role">Role</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="invite-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>{ROLE_DESCRIPTION[field.value]}</FieldDescription>
                </Field>
              )}
            />
            <SubmitButton pending={invite.isPending} className="w-full">
              Send invite
            </SubmitButton>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}
