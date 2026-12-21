import { apiUrl } from "@/lib/api/client"

/**
 * Clears the API cookies (including the ff_session hint the proxy reads) and goes to
 * /login. Used when the API says the session is gone, so the proxy cannot bounce the
 * user back into the app with a stale hint.
 */
export async function endSession(next?: string) {
  await fetch(apiUrl("/auth/logout"), { method: "POST", credentials: "include" }).catch(() => undefined)
  window.location.replace(next ? `/login?next=${encodeURIComponent(next)}` : "/login")
}
