import type { Metadata } from "next"
import { Suspense } from "react"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { AcceptInvite } from "@/features/workspaces/components/accept-invite"

export const metadata: Metadata = { title: "Join workspace" }

export default function InvitePage() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AcceptInvite />
    </Suspense>
  )
}
