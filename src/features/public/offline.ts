import { api, unwrap } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import type { operations } from "@/lib/api/schema"
import { isLocalFile, LOCAL_FILE, type UploadFn } from "@/features/renderer/upload-context"
import { createUploader } from "./upload"

export type SubmitBody = NonNullable<operations["postPublicFormsSlugSubmit"]["requestBody"]>["content"]["application/json"]

/** A finished response that still has to reach the server. */
export interface Waiting {
  /** Also sent along, so sending twice is harmless. */
  id: string
  slug: string
  body: SubmitBody
  /** The server said no for good: only the person can decide what happens to it. */
  refused?: boolean
}

interface LocalFile {
  id: string
  file: File
  addedAt: number
}

/** Files of answers that were never finished. */
const FORGET_FILES_MS = 24 * 60 * 60 * 1000
/** So that visitors of other forms don't get an empty database. */
const USED = "ff:offline"

function used(): boolean {
  try {
    return localStorage.getItem(USED) !== null
  } catch {
    return false
  }
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("Storage failed"))
  })

let opened: Promise<IDBDatabase> | null = null
function database(): Promise<IDBDatabase> {
  opened ??= (async () => {
    const request = indexedDB.open("replyforms", 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore("waiting", { keyPath: "id" })
      request.result.createObjectStore("files", { keyPath: "id" })
    }
    const db = await done(request)
    localStorage.setItem(USED, "1")
    return db
  })().catch((error: unknown) => {
    opened = null
    throw error
  })
  return opened
}

/** One step in a store. Resolves when it is safely on disk, not just accepted. */
async function run<T>(store: "waiting" | "files", mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await database()).transaction(store, mode)
  const finished = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error("Storage failed"))
  })
  const [result] = await Promise.all([done(work(tx.objectStore(store))), finished])
  return result
}

const localFiles = (body: SubmitBody) => Object.values(body.answers).flatMap((v) => (Array.isArray(v) ? v.filter(isLocalFile) : []))

export async function waitingFor(slug?: string): Promise<Waiting[]> {
  if (!used()) return []
  const all = await run<Waiting[]>("waiting", "readonly", (s) => s.getAll())
  return slug ? all.filter((w) => w.slug === slug) : all
}

export const keepForLater = (item: Waiting) => run("waiting", "readwrite", (s) => s.put(item)).then(() => undefined)

/** Off this device, with its files. */
export async function forget(item: Waiting) {
  await run("waiting", "readwrite", (s) => s.delete(item.id))
  await forgetFiles(item.body)
}

/** After a response arrived without waiting: its files are no longer needed here. */
export async function forgetFiles(body: SubmitBody) {
  for (const id of localFiles(body)) await run("files", "readwrite", (s) => s.delete(id)).catch(() => undefined)
}

/** Files wait on the device and leave together with the answers. Falls back to uploading at once when the device has no room. */
export function createLocalUploader(slug: string, accessToken?: string): UploadFn {
  const direct = createUploader(slug, accessToken)
  return async (fieldId, file, onProgress, signal) => {
    const id = LOCAL_FILE + crypto.randomUUID()
    try {
      await run("files", "readwrite", (s) => s.put({ id, file, addedAt: Date.now() } satisfies LocalFile))
      return id
    } catch {
      return direct(fieldId, file, onProgress, signal)
    }
  }
}

/** Sends one response, its files first. */
export async function deliver({ slug, body }: Pick<Waiting, "slug" | "body">) {
  const upload = createUploader(slug, body.accessToken)
  const answers: SubmitBody["answers"] = { ...body.answers }
  for (const [fieldId, value] of Object.entries(answers)) {
    if (!Array.isArray(value) || !value.some(isLocalFile)) continue
    const ids: unknown[] = []
    for (const v of value) {
      const kept = isLocalFile(v) ? await run<LocalFile | undefined>("files", "readonly", (s) => s.get(v)) : undefined
      ids.push(kept ? await upload(fieldId, kept.file, () => undefined, new AbortController().signal) : v)
    }
    answers[fieldId] = ids
  }
  return unwrap(api.POST("/public/forms/{slug}/submit", { params: { path: { slug } }, body: { ...body, answers } }))
}

/** Worth another try later: no internet, too fast, or trouble on the server. */
export const isTemporary = (error: unknown): error is ApiError => error instanceof ApiError && (error.status === 0 || error.status === 429 || error.status >= 500)

/**
 * Sends everything that waits, one after the other. Returns how long to wait before trying
 * again (ms), or null when nothing is left to send.
 */
async function sendAll(onSending: (id: string) => void): Promise<number | null> {
  for (const item of await waitingFor()) {
    if (item.refused) continue
    try {
      onSending(item.id)
      await deliver(item)
      await forget(item)
    } catch (error) {
      if (!isTemporary(error)) await keepForLater({ ...item, refused: true })
      else return (error.retryAfter ?? 30) * 1000
    }
  }
  return null
}

/** Only one tab sends at a time; the others hear about it from the database. `onSending`: this one is next. */
export async function sendWaiting(onSending: (id: string) => void = () => undefined): Promise<number | null> {
  if (!used()) return null
  if (!navigator.locks) return sendAll(onSending)
  return navigator.locks.request("ff:send", { ifAvailable: true }, (lock) => (lock ? sendAll(onSending) : 5000))
}

/** Tries refused ones again, with the password proof of now. */
export async function retryRefused(slug: string, accessToken: string | undefined) {
  for (const item of await waitingFor(slug))
    if (item.refused) await keepForLater({ ...item, refused: false, body: { ...item.body, accessToken: accessToken ?? item.body.accessToken } })
}

/** Files picked for answers that were never sent. */
export async function forgetOldFiles() {
  if (!used()) return
  const needed = new Set((await waitingFor()).flatMap((w) => localFiles(w.body)))
  const files = await run<LocalFile[]>("files", "readonly", (s) => s.getAll())
  for (const f of files) if (!needed.has(f.id) && f.addedAt < Date.now() - FORGET_FILES_MS) await run("files", "readwrite", (s) => s.delete(f.id))
}
