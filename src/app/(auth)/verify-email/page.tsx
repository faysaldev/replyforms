import type { Metadata } from "next"
import { Suspense } from "react"
import { VerifyEmail } from "@/features/auth/components/verify-email"

export const metadata: Metadata = { title: "Verify email" }

// Reads the URL (?next, ?token) on the client, so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  )
}
