"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Building2Icon } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { SubmitButton } from "@/components/app/submit-button"
import { TextField } from "@/components/app/text-field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FieldGroup } from "@/components/ui/field"
import { useResetOnHide } from "@/hooks/use-reset-on-hide"
import { ApiError } from "@/lib/api/errors"
import { handleFormError } from "@/lib/forms"
import { authSwitchHref, safeNext } from "@/lib/navigation"
import { useCompanySignIn } from "@/features/sso/api"
import { useLogin } from "../api"
import { enterApp } from "../session"
import { loginSchema, type LoginValues } from "../schemas"
import { AuthHeading } from "./auth-heading"
import { GoogleButton } from "./google-button"

const OAUTH_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled.",
  google_state: "Your Google sign-in expired. Please try again.",
  google_failed: "We couldn't sign you in with Google. Please try again.",
  google_disabled: "Google sign-in is not available right now.",
  saml_failed: "Company sign-in didn't work. Try again, or ask your administrator to check it.",
  saml_state: "Your company sign-in expired. Please try again.",
  saml_domain: "Your email address doesn't belong to this company's domain. Ask your administrator.",
  saml_email: "Your company account didn't send an email address. Ask your administrator.",
  saml_disabled: "Company sign-in is not turned on for this workspace.",
  sso_required: "Your company requires its own sign-in. Enter your email address and use company sign-in.",
}

export function LoginForm() {
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const oauthError = OAUTH_ERRORS[params.get("error") ?? ""]
  const login = useLogin()
  const company = useCompanySignIn()

  /** Goes to the company's own sign-in page, when this address has one. */
  const companySignIn = async () => {
    if (!(await form.trigger("email", { shouldFocus: true }))) return
    company.mutate(
      { email: form.getValues("email"), next },
      {
        onSuccess: (url) => {
          if (url) window.location.assign(url)
          else form.setError("email", { message: "There is no company sign-in for this address. Use your password." })
        },
        onError: (error) => handleFormError(error, form.setError, ["email"]),
      },
    )
  }

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params.get("email") ?? "", password: "" },
  })

  useResetOnHide(() => form.reset())

  const onSubmit = form.handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: () => enterApp(next),
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) {
          form.setError("password", { message: "Incorrect email or password" })
          return
        }
        if (error instanceof ApiError && error.status === 403 && error.details.some((d) => d.path === "sso")) {
          void companySignIn()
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
          <SubmitButton pending={login.isPending || login.isSuccess} className="w-full">
            Sign in
          </SubmitButton>
          <SubmitButton type="button" variant="outline" className="w-full" pending={company.isPending} onClick={() => void companySignIn()}>
            {!company.isPending && <Building2Icon data-icon="inline-start" />} Use company sign-in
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
