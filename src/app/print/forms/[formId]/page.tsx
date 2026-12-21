import type { Metadata } from "next"
import { Suspense } from "react"
import { FullPageLoader } from "@/components/app/full-page-loader"
import { PrintForm } from "@/features/print/print-form"

export const metadata: Metadata = { title: "Form preview", robots: { index: false } }

export default function Page() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PrintForm />
    </Suspense>
  )
}
