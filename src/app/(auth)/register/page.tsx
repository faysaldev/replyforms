import type { Metadata } from "next"
import { Suspense } from "react"
import { RegisterForm } from "@/features/auth/components/register-form"

export const metadata: Metadata = { title: "Create account" }

// Reads the URL (?next, ?token) on the client, so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  )
}
