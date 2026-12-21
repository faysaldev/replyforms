"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { MailCheckIcon } from "lucide-react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { handleFormError } from "@/lib/forms"
import { useForgotPassword } from "../api"
import { forgotPasswordSchema, type ForgotPasswordValues } from "../schemas"
import { AuthHeading } from "./auth-heading"

export function ForgotPasswordForm() {
  const forgot = useForgotPassword()
  const form = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } })

  if (forgot.isSuccess) {
    return (
      <div className="space-y-6 text-center">
        <MailCheckIcon className="mx-auto size-10 text-muted-foreground" />
        <AuthHeading
          title="Check your inbox"
          description={`If an account exists for ${form.getValues("email")}, we've sent a link to reset your password. It expires in 1 hour.`}
        />
        <Button variant="outline" asChild className="w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    )
  }

  return (
    <>
      <AuthHeading title="Reset your password" description="Enter your email and we'll send you a reset link." />
      <form
        noValidate
        onSubmit={form.handleSubmit(({ email }) =>
          forgot.mutate(email, { onError: (error) => handleFormError(error, form.setError, ["email"]) }),
        )}
      >
        <FieldGroup>
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" autoFocus />
          <SubmitButton pending={forgot.isPending} className="w-full">
            Send reset link
          </SubmitButton>
        </FieldGroup>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-muted-foreground underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  )
}
