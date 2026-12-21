import type { Metadata } from "next"
import { Suspense } from "react"
import { LoginForm } from "@/features/auth/components/login-form"

export const metadata: Metadata = { title: "Sign in" }

// Reads the URL (?next, ?token) on the client, so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
