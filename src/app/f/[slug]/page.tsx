import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { LogoMark } from "@/components/app/logo"
import { FormSkeleton } from "@/features/public/components/form-skeleton"
import { LiveForm } from "@/features/public/components/live-form"
import { getPublicForm } from "@/lib/api/server"

export async function generateMetadata({ params }: PageProps<"/f/[slug]">): Promise<Metadata> {
  const form = await getPublicForm((await params).slug)
  if (!form) return { title: "Form not found", robots: { index: false } }
  const description = form.description?.slice(0, 200) ?? `Fill in “${form.title}”.`
  return {
    title: { absolute: form.title },
    description,
    openGraph: { title: form.title, description, type: "website" },
    robots: form.open ? undefined : { index: false },
  }
}

async function FormLoader({ params }: { params: PageProps<"/f/[slug]">["params"] }) {
  const form = await getPublicForm((await params).slug)
  if (!form) notFound()
  return <LiveForm form={form} />
}

/** Public, unauthenticated form page: /f/<slug>. */
export default function PublicFormPage({ params }: PageProps<"/f/[slug]">) {
  return (
    <div className="flex min-h-svh flex-col items-center bg-muted/40 px-4 py-8 md:py-14">
      <main className="w-full max-w-2xl rounded-2xl border bg-background p-6 shadow-sm md:p-10">
        <Suspense fallback={<FormSkeleton />}>
          <FormLoader params={params} />
        </Suspense>
      </main>
      <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <LogoMark className="size-4 rounded text-[9px]" /> Made with FormForge
      </Link>
    </div>
  )
}
