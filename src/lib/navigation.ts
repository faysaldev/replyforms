/** Only same-site relative paths are allowed as post-login destinations. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback
  return next
}

export const workspacePath = (slug: string, rest = "") => `/w/${slug}${rest}`

const LAST_WORKSPACE_KEY = "ff:last-workspace"

export const lastWorkspace = {
  get(): string | null {
    try {
      return localStorage.getItem(LAST_WORKSPACE_KEY)
    } catch {
      return null
    }
  },
  set(slug: string) {
    try {
      localStorage.setItem(LAST_WORKSPACE_KEY, slug)
    } catch {
      /* private mode: not important */
    }
  },
}

/** Link between /login and /register that keeps ?next= and ?email= (e.g. from an invite). */
export function authSwitchHref(path: "/login" | "/register", next: string, email: string | null) {
  const qs = new URLSearchParams()
  if (next !== "/dashboard") qs.set("next", next)
  if (email) qs.set("email", email)
  const query = qs.toString()
  return query ? `${path}?${query}` : path
}
