import { apiUrl } from "@/lib/api/client"

/**
 * Leaves with a full page load, so nothing of this account stays in memory. The browser may
 * still keep this page as it was and show it again with Back: then it loads afresh, and
 * whoever is not signed in ends up at /login.
 */
export function leaveApp(to = "/login") {
  window.addEventListener("pagehide", () => {
    document.documentElement.style.visibility = "hidden" // nothing to see while it reloads
  })
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) window.location.reload()
  })
  window.location.replace(to)
}

/**
 * Goes on after signing in, also with a full page load: whatever the last account left in
 * memory is gone, and it doesn't depend on a page the router prepared before.
 */
export const enterApp = (to: string) => window.location.replace(to)

/**
 * Clears the API cookies (including the ff_session hint the proxy reads) and goes to
 * /login. Used when the API says the session is gone, so the proxy cannot bounce the
 * user back into the app with a stale hint.
 */
export async function endSession(next?: string) {
  await fetch(apiUrl("/auth/logout"), { method: "POST", credentials: "include" }).catch(() => undefined)
  leaveApp(next ? `/login?next=${encodeURIComponent(next)}` : undefined)
}
