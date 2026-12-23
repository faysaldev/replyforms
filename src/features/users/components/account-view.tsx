"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { BadgeCheckIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { PageHeader } from "@/components/app/page-header"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useLogout } from "@/features/auth/api"
import { leaveApp } from "@/features/auth/session"
import { newPassword } from "@/features/auth/schemas"
import { NotificationPreferencesCard } from "@/features/notifications/components/preferences-card"
import { LeaveWorkspace } from "@/features/workspaces/components/settings/danger-zone"
import { useWorkspace } from "@/features/workspaces/context"
import { ROLE_DESCRIPTION, ROLE_LABEL } from "@/features/workspaces/roles"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"
import { errorMessage } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { useChangePassword, useUpdateProfile } from "../api"

const profileSchema = z.object({ name: z.string().trim().min(1, "Name is required").max(100) })

function ProfileCard() {
  const { user } = useWorkspace()
  const update = useUpdateProfile()
  const form = useForm({ resolver: zodResolver(profileSchema), values: { name: user.name ?? "" } })

  return (
    <Card>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          update.mutate(values, {
            onSuccess: () => toast.success("Profile saved"),
            onError: (e) => handleFormError(e, form.setError, ["name"]),
          }),
        )}
      >
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>How you appear to teammates.</CardDescription>
        </CardHeader>
        <CardContent className="py-6">
          <FieldGroup>
            <TextField control={form.control} name="name" label="Full name" autoComplete="name" />
            <Field>
              <FieldLabel htmlFor="account-email" className="flex items-center gap-2">
                Email
                {user.emailVerified ? (
                  <Badge variant="secondary" className="gap-1">
                    <BadgeCheckIcon className="size-3" /> Verified
                  </Badge>
                ) : (
                  <Badge variant="outline">Not verified</Badge>
                )}
              </FieldLabel>
              <Input id="account-email" value={user.email} disabled readOnly />
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end border-t">
          <SubmitButton pending={update.isPending} disabled={!form.formState.isDirty}>
            Save
          </SubmitButton>
        </CardFooter>
      </form>
    </Card>
  )
}

const passwordSchema = z
  .object({ currentPassword: z.string(), newPassword, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: "Passwords do not match", path: ["confirm"] })

function PasswordCard() {
  const { user } = useWorkspace()
  const change = useChangePassword()
  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  })
  useResetOnHide(() => form.reset())

  return (
    <Card>
      <form
        noValidate
        onSubmit={form.handleSubmit(({ currentPassword, newPassword }) => {
          if (user.hasPassword && !currentPassword) {
            form.setError("currentPassword", { message: "Current password is required" })
            return
          }
          change.mutate(
            { currentPassword: user.hasPassword ? currentPassword : undefined, newPassword },
            {
              onSuccess: () => {
                toast.success("Password updated. Other devices were signed out.")
                form.reset()
              },
              onError: (e) => handleFormError(e, form.setError, ["currentPassword", "newPassword"]),
            },
          )
        })}
      >
        <CardHeader>
          <CardTitle>{user.hasPassword ? "Change password" : "Set a password"}</CardTitle>
          <CardDescription>
            {user.hasPassword ? "Changing it signs you out on every other device." : "You sign in with Google. Add a password to also sign in with your email."}
          </CardDescription>
        </CardHeader>
        <CardContent className="py-6">
          <FieldGroup>
            {user.hasPassword && <TextField control={form.control} name="currentPassword" label="Current password" type="password" autoComplete="current-password" />}
            <TextField control={form.control} name="newPassword" label="New password" type="password" autoComplete="new-password" description="At least 8 characters." />
            <TextField control={form.control} name="confirm" label="Confirm new password" type="password" autoComplete="new-password" />
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end border-t">
          <SubmitButton pending={change.isPending}>Update password</SubmitButton>
        </CardFooter>
      </form>
    </Card>
  )
}

/** Admins find this in the workspace settings. */
function WorkspaceCard() {
  const { workspace, can } = useWorkspace()
  if (can("ADMIN")) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>{workspace.name}</CardTitle>
        <CardDescription>
          You are {workspace.role === "EDITOR" ? "an" : "a"} {ROLE_LABEL[workspace.role].toLowerCase()} here: {ROLE_DESCRIPTION[workspace.role].toLowerCase()}. An owner or admin
          can change that.
        </CardDescription>
      </CardHeader>
      <CardFooter className="justify-end border-t">
        <LeaveWorkspace />
      </CardFooter>
    </Card>
  )
}

function SessionsCard() {
  const logout = useLogout()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sessions</CardTitle>
        <CardDescription>Lost a device or signed in somewhere public? Sign out everywhere, including here.</CardDescription>
      </CardHeader>
      <CardFooter className="justify-end border-t">
        <Button
          variant="outline"
          disabled={logout.isPending}
          onClick={() =>
            logout.mutate("all", {
              onSuccess: () => leaveApp(),
              onError: (e) => toast.error(errorMessage(e)),
            })
          }
        >
          Sign out of all devices
        </Button>
      </CardFooter>
    </Card>
  )
}

export function AccountView() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader title="Account" description="Your profile, notifications, password and sessions." />
      <ProfileCard />
      <NotificationPreferencesCard />
      <PasswordCard />
      <WorkspaceCard />
      <SessionsCard />
    </div>
  )
}
