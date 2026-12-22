const prefix = (slug: string) => `ff:draft:${slug}:`
export const draftKeyOf = (slug: string, version: number) => `${prefix(slug)}v${version}`

/** Every version's draft: one left by an older version can't be restored, so it must not stay on the device. */
export function forgetDrafts(slug: string) {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix(slug))) localStorage.removeItem(key)
  } catch {
    /* storage blocked: nothing was kept */
  }
}
