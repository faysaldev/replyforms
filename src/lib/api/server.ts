import "server-only"
import { headers } from "next/headers"
import { cache } from "react"
import { pickLanguage } from "@/features/i18n/languages"
import type { components } from "./schema"
import { onBehalfOf } from "./visitor"

export type PublicForm = components["schemas"]["PublicForm"]

/** Server-side base URL (inside Docker the API is reachable at a different host than from browsers). */
const SERVER_API_URL = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100/api/v1"

/**
 * The live form for /f/[slug] and /embed/[slug]. `cache()` dedupes the call between
 * generateMetadata and the page within one request; there is no cross-request caching,
 * so a fresh publish shows up immediately (the API caches in Redis).
 */
export const getPublicForm = cache(async (slug: string): Promise<PublicForm | null> => {
  const res = await fetch(`${SERVER_API_URL}/public/forms/${encodeURIComponent(slug)}`, { cache: "no-store", headers: onBehalfOf(await headers()) })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Failed to load form (${res.status})`)
  const body = (await res.json()) as { data: { form: PublicForm } }
  return body.data.form
})

/** The language to show first. Decided on the server, so the first paint is already right. */
export async function requestLanguage(form: PublicForm, searchParams: Promise<Record<string, string | string[] | undefined>>) {
  const { lang } = await searchParams
  return pickLanguage(form.schema.languages, [lang ?? null].flat()[0], (await headers()).get("accept-language"))
}
