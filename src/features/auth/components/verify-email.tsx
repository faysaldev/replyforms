"use client"

import { CircleCheckIcon, CircleXIcon } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { useVerifyEmail } from "../api"
import { AuthHeading } from "./auth-heading"

export function VerifyEmail() {
  const token = useSearchParams().get("token")
  const verify = useVerifyEmail()
  const started = useRef(false)

  // Tokens are single-use: guard against React strict-mode double effects.
  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    verify.mutate(token)
  }, [token, verify])

  if (!token || verify.isError) {
    return (
      <div className="space-y-6 text-center">
        <CircleXIcon className="mx-auto size-10 text-destructive" />
        <AuthHeading
          title="Link not valid"
          description={token ? errorMessage(verify.error) : "This verification link is missing its token."}
        />
        <p className="text-sm text-muted-foreground">Sign in and use “Resend email” on your dashboard to get a new link.</p>
        <Button asChild className="w-full">
          <Link href="/">Go to dashboard</Link>
        </Button>
      </div>
    )
  }

  if (verify.isSuccess) {
    return (
      <div className="space-y-6 text-center">
        <CircleCheckIcon className="mx-auto size-10 text-emerald-600" />
        <AuthHeading title="Email verified" description="Thanks! Your email address is confirmed." />
        <Button asChild className="w-full">
          <Link href="/">Continue</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center" role="status">
      <Spinner className="size-6 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Verifying your email…</p>
    </div>
  )
}
