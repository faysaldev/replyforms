import createClient from "openapi-fetch"
import { ApiError } from "./errors"
import type { paths } from "./schema"

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100/api/v1"

/** Calls that must never trigger a refresh-and-retry. */
const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"]

/** The server refused to renew the session: signed out in another tab, or it expired. */
export const SESSION_OVER = "rf:session-over"

let refreshInFlight: Promise<boolean> | null = null

/**
 * Single-flight refresh: if ten requests fail with 401 at once, only one
 * POST /auth/refresh is sent and all ten wait for it. This matters because
 * the server treats a replayed refresh token as theft and revokes every session.
 */
function refreshSession(): Promise<boolean> {
  refreshInFlight ??= fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" })
    .then((res) => {
      if (res.status === 401) window.dispatchEvent(new Event(SESSION_OVER))
      return res.ok
    })
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null
    })
  return refreshInFlight
}

async function fetchWithRefresh(request: Request): Promise<Response> {
  const retry = request.clone()
  const response = await fetch(request)
  if (response.status !== 401 || NO_REFRESH.some((path) => request.url.includes(path))) return response
  return (await refreshSession()) ? fetch(retry) : response
}

/** Fully typed client generated from the server's OpenAPI document (pnpm api:types). */
export const api = createClient<paths>({
  baseUrl: API_URL,
  credentials: "include",
  fetch: fetchWithRefresh,
})

type Envelope<T> = { success: boolean; data: T }

/** Returns the `data` of the success envelope, or throws ApiError. */
export async function unwrap<T>(call: Promise<{ data?: Envelope<T>; error?: unknown; response: Response }>): Promise<T> {
  let result: Awaited<typeof call>
  try {
    result = await call
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach the server. Check your connection and try again.")
  }
  if (result.error !== undefined || !result.data) throw ApiError.from(result.error, result.response.status, Number(result.response.headers.get("Retry-After")) || undefined)
  return result.data.data
}

/** Full URL for browser navigations to the API (e.g. Google sign-in). */
export const apiUrl = (path: string) => `${API_URL}${path}`
