const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

/** 10-char base62 id for pages, fields and options (server accepts [A-Za-z0-9_-]{4,32}). */
export function newId(length = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length * 2))
  let id = ""
  for (const byte of bytes) {
    if (byte < 248) id += ALPHABET[byte % 62] // 248 = 62 * 4: unbiased
    if (id.length === length) return id
  }
  return id + newId(length - id.length)
}
