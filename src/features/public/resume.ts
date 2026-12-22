/** "Save and continue later" links: /f/<slug>#resume=<token>. */

const key = (slug: string) => `ff:resume:${slug}`

/**
 * Takes the token out of the address bar (so it isn't shared by copying the link) and keeps
 * it for this tab: saving again updates the same link, and submitting retires it.
 */
export function takeResumeToken(slug: string): string | null {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("resume")
  if (!token) return null
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
  try {
    sessionStorage.setItem(key(slug), token)
  } catch {
    /* storage blocked: the link still opens, saving again makes a new one */
  }
  return token
}

export function currentResumeToken(slug: string): string | undefined {
  try {
    return sessionStorage.getItem(key(slug)) ?? undefined
  } catch {
    return undefined
  }
}

export function forgetResumeToken(slug: string) {
  try {
    sessionStorage.removeItem(key(slug))
  } catch {
    /* nothing was kept */
  }
}
