import type { Metadata } from "next"
import { Suspense } from "react"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { ApprovalLinkView } from "@/features/approvals/components/approval-link-view"

// The link itself is the permission: keep it out of search engines and other sites' logs.
export const metadata: Metadata = { title: "Approve a response", robots: { index: false, follow: false }, referrer: "no-referrer" }

export default function ApprovePage() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <ApprovalLinkView />
    </Suspense>
  )
}
