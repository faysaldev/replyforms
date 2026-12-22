import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { socialImage } from "@/lib/brand"
import { FormCredit } from "@/components/app/logo"
import { FormSkeleton } from "@/features/public/components/form-skeleton"
import { LiveForm } from "@/features/public/components/live-form"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { getPublicForm, requestLanguage } from "@/lib/api/server"

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const form = await getPublicForm((await params).slug)
  if (!form) return { title: "Form not found", robots: { index: false } }
  const { share } = form
  const title = share.title ?? form.title
  const description = share.description ?? form.description?.slice(0, 200) ?? `Fill in “${form.title}”.`
  const images = [share.imageUrl ?? socialImage]
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, type: "website", siteName: "ReplyForms", images },
    twitter: { card: "summary_large_image", title, description, images },
    robots: { index: form.open && !form.locked && !share.noIndex },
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
async function FormLoader({ params, searchParams }: PageProps<"/f/[slug]">) {
  const form = await getPublicForm((await params).slug)
  if (!form) notFound()
  const language = await requestLanguage(form, searchParams)
  return (
    <ThemedFormFrame theme={form.theme} logoUrl={form.theme.logoUrl} customCss={form.theme.customCss} footer={form.theme.hideBranding ? null : <MadeWith />}>
      <LiveForm form={form} language={language} />
    </ThemedFormFrame>
  )
}

/** Public, unauthenticated form page: /f/<slug>. */
export default function PublicFormPage(props: PageProps<"/f/[slug]">) {
  return (
    <Suspense
      fallback={
        <ThemedFormFrame theme={null}>
          <FormSkeleton />
        </ThemedFormFrame>
      }
    >
      <FormLoader {...props} />
    </Suspense>
  )
}
