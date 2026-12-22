import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { FormCredit } from "@/components/app/logo"
import { FormSkeleton } from "@/features/public/components/form-skeleton"
import { LiveForm } from "@/features/public/components/live-form"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { getPublicForm } from "@/lib/api/server"

export const metadata: Metadata = { robots: { index: false } }

async function FormLoader({ params }: { params: PageProps<"/embed/[slug]">["params"] }) {
  const form = await getPublicForm((await params).slug)
  if (!form) notFound()
  return (
    <ThemedFormFrame
      theme={form.theme}
      logoUrl={form.theme.logoUrl}
      embedded
      footer={
        form.theme.hideBranding ? null : (
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full justify-center bg-background py-3 text-foreground hover:underline"
          >
            <FormCredit />
          </a>
        )
      }
    >
      <LiveForm form={form} embedded />
    </ThemedFormFrame>
  )
}

/** Chrome-less, themed form for iframes (see public/embed.js). Framing is allowed by next.config headers. */
export default function EmbedPage({ params }: PageProps<"/embed/[slug]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <FormLoader params={params} />
    </Suspense>
  )
}
