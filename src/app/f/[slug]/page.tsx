import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { socialImage } from "@/lib/brand"
import { FormCredit } from "@/components/app/logo"
import { FormSkeleton } from "@/features/public/components/form-skeleton"
import { LiveForm } from "@/features/public/components/live-form"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { getPublicForm } from "@/lib/api/server"

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const form = await getPublicForm((await params).slug)
  if (!form) return { title: "Form not found", robots: { index: false } }
  const description = form.description?.slice(0, 200) ?? `Fill in “${form.title}”.`
  return {
    title: { absolute: form.title },
    description,
    openGraph: { title: form.title, description, type: "website", siteName: "ReplyForms", images: [socialImage] },
    robots: { index: form.open },
  }
}

function MadeWith() {
  return (
    <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-xs hover:underline">
      <FormCredit />
    </Link>
  )
}

/** The theme is applied on the server, so the first paint already has the form's colours. */
async function FormLoader({ params }: { params: PageProps<"/f/[slug]">["params"] }) {
  const form = await getPublicForm((await params).slug)
  if (!form) notFound()
  return (
    <ThemedFormFrame theme={form.theme} logoUrl={form.theme.logoUrl} footer={form.theme.hideBranding ? null : <MadeWith />}>
      <LiveForm form={form} />
    </ThemedFormFrame>
  )
}

/** Public, unauthenticated form page: /f/<slug>. */
export default function PublicFormPage({ params }: PageProps<"/f/[slug]">) {
  return (
    <Suspense
      fallback={
        <ThemedFormFrame theme={null}>
          <FormSkeleton />
        </ThemedFormFrame>
      }
    >
      <FormLoader params={params} />
    </Suspense>
  )
}
