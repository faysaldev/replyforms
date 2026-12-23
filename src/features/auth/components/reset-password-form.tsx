"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleCheckIcon } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { ApiError } from "@/lib/api/errors"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"
import { handleFormError } from "@/lib/forms"
import { useResetPassword } from "../api"
import { resetPasswordSchema, type ResetPasswordValues } from "../schemas"
import { AuthHeading } from "./auth-heading"

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? ""
  const reset = useResetPassword()
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  })
  useResetOnHide(() => form.reset())

  if (reset.isSuccess) {
    return (
      <div className="space-y-6 text-center">
        <CircleCheckIcon className="mx-auto size-10 text-emerald-600" />
        <AuthHeading title="Password updated" description="You've been signed out everywhere. Sign in with your new password." />
        <Button asChild className="w-full">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    )
  }

  const linkBroken = !token || (reset.error instanceof ApiError && reset.error.status === 400)

  return (
    <>
      <AuthHeading title="Choose a new password" description="This signs you out of every device." />
      {linkBroken && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>
            This reset link is invalid or has expired.{" "}
            <Link href="/forgot-password" className="font-medium underline underline-offset-4">
              Request a new one
            </Link>
            .
          </AlertDescription>
        </Alert>
      )}
      <form
        noValidate
        onSubmit={form.handleSubmit(({ password }) =>
          reset.mutate(
            { token, password },
            {
              onError: (error) => {
                if (error instanceof ApiError && error.status === 400) return // shown as the alert above
                handleFormError(error, form.setError, ["password"])
              },
            },
          ),
        )}
      >
        <FieldGroup>
          <TextField control={form.control} name="password" label="New password" type="password" autoComplete="new-password" autoFocus />
          <TextField control={form.control} name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
          <SubmitButton pending={reset.isPending} disabled={!token} className="w-full">
            Update password
          </SubmitButton>
        </FieldGroup>
      </form>
    </>
  )
}
