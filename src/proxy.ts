import { NextResponse, type NextRequest } from "next/server"
import { onBehalfOf } from "@/lib/api/visitor"
import { OWN_DOMAIN_HEADER, OWN_DOMAIN_PATH_HEADER } from "@/lib/own-domain"
import { safeNext } from "@/lib/navigation"

/**
 * Optimistic route guard. `ff_session` is a hint cookie set by the API next to the
 * real (httpOnly) tokens; it only decides where to send people early. The API is
 * still what enforces auth, and the app shell signs out if /users/me says 401.
 */
const SESSION_COOKIE = "ff_session"
const GUEST_ONLY = ["/login", "/register"]

const API_URL = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100/api/v1"
/** Without a configured address we can't tell our own domain from a customer's. */
const APP_HOST = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname : null

function isCustomDomain(host: string) {
  if (host.endsWith(".localhost")) return true // for trying a custom domain on your own computer
  if (!APP_HOST || host === APP_HOST || host === "localhost" || /^[\d.]+$|^\[/.test(host)) return false
  return host !== process.env.VERCEL_URL && host !== process.env.VERCEL_BRANCH_URL
}

/** On a customer's domain only their forms exist: never the app, its sign-in or anyone else's form. */
async function customDomain(request: NextRequest, host: string) {
  const { pathname, search } = request.nextUrl
  let slug: string | null
  try {
    const res = await fetch(`${API_URL}/public/domains/resolve?${new URLSearchParams({ host, path: pathname })}`, {
      cache: "no-store",
      headers: onBehalfOf(request.headers),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok && res.status !== 404 && res.status !== 422) throw new Error(`Domain lookup failed (${res.status})`)
    slug = res.ok ? ((await res.json()) as { data: { slug: string } }).data.slug : null
  } catch {
    return new NextResponse("This page can't be loaded right now. Please try again in a minute.", { status: 503, headers: { "Retry-After": "30" } })
  }
  const headers = new Headers(request.headers)
  headers.set(OWN_DOMAIN_HEADER, "1")
  headers.set(OWN_DOMAIN_PATH_HEADER, pathname)
  // An address without a form shows the form pages' own "doesn't exist" screen.
  return NextResponse.rewrite(new URL(`/f/${slug ?? "none"}${slug ? search : ""}`, request.url), { request: { headers } })
}

export function proxy(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").replace(/:\d+$/, "").toLowerCase()
  if (isCustomDomain(host)) return customDomain(request, host)

  const { pathname, search } = request.nextUrl
  const signedIn = request.cookies.has(SESSION_COOKIE)

  if (signedIn && pathname === "/") return NextResponse.redirect(new URL("/dashboard", request.url))

  if (!signedIn && (pathname === "/dashboard" || pathname.startsWith("/w/") || pathname.startsWith("/print/"))) {
    const url = new URL("/login", request.url)
    url.searchParams.set("next", pathname + search)
    return NextResponse.redirect(url)
  }

  if (signedIn && GUEST_ONLY.includes(pathname)) {
    const next = request.nextUrl.searchParams.get("next")
    const target = safeNext(next)
    return NextResponse.redirect(new URL(target, request.url))
  }

  return NextResponse.next()
}

export const config = {
  // Every page, for custom domains. Files (anything with a dot) are the same on every domain.
  matcher: ["/((?!_next/|.*\\.).*)"],
}
