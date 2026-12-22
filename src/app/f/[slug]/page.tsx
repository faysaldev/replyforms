import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { site, socialImage } from "@/lib/brand"
import { OWN_DOMAIN_HEADER, OWN_DOMAIN_PATH_HEADER } from "@/lib/own-domain"
import { FormCredit } from "@/components/app/logo"
import { FormSkeleton } from "@/features/public/components/form-skeleton"
import { LiveForm } from "@/features/public/components/live-form"
import { ThemedFormFrame } from "@/features/themes/themed-form-frame"
import { getPublicForm, requestLanguage } from "@/lib/api/server"

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const form = await getPublicForm((await params).slug)
  if (!form) return { title: "Form not found", robots: { index: false } }
  const { share } = form
  const own = await ownDomain()
  const title = share.title ?? form.title
  const description = share.description ?? form.description?.slice(0, 200) ?? `Fill in “${form.title}”.`
  const images = [share.imageUrl ?? socialImage]
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, type: "website", siteName: own.is ? undefined : "ReplyForms", images },
    // Only a form that works without internet can be installed.
    manifest: form.settings.offline ? `/f/${form.slug}/manifest.webmanifest${own.is ? `?start=${encodeURIComponent(own.path)}` : ""}` : null,
    twitter: { card: "summary_large_image", title, description, images },
    robots: { index: form.open && !form.locked && !share.noIndex },
  }
}

async function ownDomain() {
  const h = await headers()
  return { is: h.has(OWN_DOMAIN_HEADER), path: h.get(OWN_DOMAIN_PATH_HEADER) ?? "/" }
}

function MadeWith({ ownDomain }: { ownDomain: boolean }) {
  return (
    <a href={ownDomain ? site.href : "/"} className="mt-6 inline-flex items-center gap-1.5 text-xs hover:underline">
      <FormCredit />
    </a>
  )
}

/** The theme is applied on the server, so the first paint already has the form's colours. */
async function FormLoader({ params, searchParams }: PageProps<"/f/[slug]">) {
  const form = await getPublicForm((await params).slug)
  if (!form) notFound()
  const language = await requestLanguage(form, searchParams)
  const own = (await ownDomain()).is
  return (
    <ThemedFormFrame theme={form.theme} logoUrl={form.theme.logoUrl} customCss={form.theme.customCss} footer={form.theme.hideBranding ? null : <MadeWith ownDomain={own} />}>
      <LiveForm form={form} language={language} ownDomain={own} />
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
