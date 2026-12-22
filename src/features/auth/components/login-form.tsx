"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FieldGroup } from "@/components/ui/field"
import { ApiError } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { authSwitchHref, safeNext } from "@/lib/navigation"
import { useLogin } from "../api"
import { loginSchema, type LoginValues } from "../schemas"
import { AuthHeading } from "./auth-heading"
import { GoogleButton } from "./google-button"

const OAUTH_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled.",
  google_state: "Your Google sign-in expired. Please try again.",
  google_failed: "We couldn't sign you in with Google. Please try again.",
  google_disabled: "Google sign-in is not available right now.",
}

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const oauthError = OAUTH_ERRORS[params.get("error") ?? ""]
  const login = useLogin()

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params.get("email") ?? "", password: "" },
  })

  const onSubmit = form.handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: () => router.replace(next),
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) {
          form.setError("password", { message: "Incorrect email or password" })
          return
        }
        handleFormError(error, form.setError, ["email", "password"])
      },
    }),
  )

  return (
    <>
      <AuthHeading title="Welcome back" description="Sign in to your ReplyForms account." />
      {oauthError && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{oauthError}</AlertDescription>
        </Alert>
      )}
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <GoogleButton next={next} />
          <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" autoFocus />
          <TextField
            control={form.control}
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            labelAction={
              <Link href="/forgot-password" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
                Forgot password?
              </Link>
            }
          />
          <SubmitButton pending={login.isPending} className="w-full">
            Sign in
          </SubmitButton>
        </FieldGroup>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to ReplyForms?{" "}
        <Link href={authSwitchHref("/register", next, params.get("email"))} className="font-medium text-foreground underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </>
  )
}
