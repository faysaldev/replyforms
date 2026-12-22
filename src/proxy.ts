import { safeNext } from "@/lib/navigation"
import { NextResponse, type NextRequest } from "next/server"

/**
 * Optimistic route guard. `ff_session` is a hint cookie set by the API next to the
 * real (httpOnly) tokens; it only decides where to send people early. The API is
 * still what enforces auth, and the app shell signs out if /users/me says 401.
 */
const SESSION_COOKIE = "ff_session"
const GUEST_ONLY = ["/login", "/register"]

export function proxy(request: NextRequest) {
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
  matcher: ["/", "/dashboard", "/w/:path*", "/print/:path*", "/login", "/register"],
}
