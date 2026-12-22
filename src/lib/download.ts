/** Saves bytes we already have as a file on the user's device. */
export function saveBlob(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement("a"), { href, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

/** The server's file name, or a fallback when the header isn't readable. */
export const fileNameOf = (response: Response, fallback: string) => /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? fallback
