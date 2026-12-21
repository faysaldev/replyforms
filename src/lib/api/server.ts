import "server-only"
import { cache } from "react"
import type { components } from "./schema"

export type PublicForm = components["schemas"]["PublicForm"]

/** Server-side base URL (inside Docker the API is reachable at a different host than from browsers). */
const SERVER_API_URL = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100/api/v1"

/**
 * The live form for /f/[slug] and /embed/[slug]. `cache()` dedupes the call between
 * generateMetadata and the page within one request; there is no cross-request caching,
 * so a fresh publish shows up immediately (the API caches in Redis).
 */
export const getPublicForm = cache(async (slug: string): Promise<PublicForm | null> => {
  const res = await fetch(`${SERVER_API_URL}/public/forms/${encodeURIComponent(slug)}`, { cache: "no-store" })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Failed to load form (${res.status})`)
  const body = (await res.json()) as { data: { form: PublicForm } }
  return body.data.form
})
