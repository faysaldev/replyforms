import { workspacePath } from "@/lib/navigation"

/** The list of forms as it was last shown: folder, tab and search. */
let last: { slug: string; query: string } | null = null

export function rememberFormsList(slug: string, query: string) {
  last = { slug, query }
}

/**
 * Where "Back to forms" goes: the list someone came from, unless that shows another folder
 * than the form is in; else the form's own folder.
 */
export function formsListPath(slug: string, folderId?: string | null): string {
  if (last?.slug === slug) {
    const folder = new URLSearchParams(last.query).get("folder")
    if (!folder || folder === (folderId ?? "none")) return workspacePath(slug, `/forms${last.query && `?${last.query}`}`)
  }
  return workspacePath(slug, folderId ? `/forms?folder=${folderId}` : "/forms")
}
