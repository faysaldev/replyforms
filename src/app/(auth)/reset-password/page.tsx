import type { Metadata } from "next"
import { Suspense } from "react"
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form"

export const metadata: Metadata = { title: "Reset password" }

// Reads the URL (?next, ?token) on the client, so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  )
}
