"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { FieldGroup } from "@/components/ui/field"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"
import { handleFormError } from "@/lib/forms"
import { authSwitchHref, safeNext } from "@/lib/navigation"
import { useRegister } from "../api"
import { enterApp } from "../session"
import { registerSchema, type RegisterValues } from "../schemas"
import { AuthHeading } from "./auth-heading"
import { GoogleButton } from "./google-button"

export function RegisterForm() {
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const register = useRegister()

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: params.get("email") ?? "", password: "" },
  })

  useResetOnHide(() => form.reset())

  const onSubmit = form.handleSubmit((values) =>
    register.mutate(values, {
      onSuccess: () => enterApp(next),
      onError: (error) => handleFormError(error, form.setError, ["name", "email", "password"]),
    }),
  )

  return (
    <>
      <AuthHeading title="Create your account" description="Start building forms in under a minute." />
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <GoogleButton next={next} />
          <TextField control={form.control} name="name" label="Full name" autoComplete="name" autoFocus />
          <TextField control={form.control} name="email" label="Work email" type="email" autoComplete="email" />
          <TextField
            control={form.control}
            name="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            description="At least 8 characters."
          />
          <SubmitButton pending={register.isPending || register.isSuccess} className="w-full">
            Create account
          </SubmitButton>
        </FieldGroup>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={authSwitchHref("/login", next, params.get("email"))} className="font-medium text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
