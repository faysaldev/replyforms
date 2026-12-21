import type { Metadata } from "next"
import { Suspense } from "react"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { PrintResponse } from "@/features/print/print-response"

export const metadata: Metadata = { title: "Response", robots: { index: false } }

export default function Page() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PrintResponse />
    </Suspense>
  )
}
