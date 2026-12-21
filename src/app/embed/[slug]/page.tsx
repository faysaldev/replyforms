import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { FormSkeleton } from "@/features/public/components/form-skeleton"
import { LiveForm } from "@/features/public/components/live-form"
import { getPublicForm } from "@/lib/api/server"

export const metadata: Metadata = { robots: { index: false } }

async function FormLoader({ params }: { params: PageProps<"/embed/[slug]">["params"] }) {
  const form = await getPublicForm((await params).slug)
  if (!form) notFound()
  return <LiveForm form={form} embedded />
}

/** Chrome-less form for iframes (see public/embed.js). Framing is allowed by next.config headers. */
export default function EmbedPage({ params }: PageProps<"/embed/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-2xl p-4 md:p-6">
      <Suspense fallback={<FormSkeleton />}>
        <FormLoader params={params} />
      </Suspense>
    </main>
  )
}
