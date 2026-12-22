/**
 * Our server asks the API on behalf of a visitor. Without their address all visitors together
 * would count as one and share a single rate limit. The last entry is the one our own proxy
 * added; earlier ones can be made up by the visitor.
 */
export function onBehalfOf(headers: Pick<Headers, "get">): HeadersInit {
  const ip = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
  return ip ? { "X-Forwarded-For": ip } : {}
}
