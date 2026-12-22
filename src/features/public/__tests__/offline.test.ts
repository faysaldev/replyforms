// @vitest-environment jsdom
import "fake-indexeddb/auto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError } from "@/lib/api/errors"

const post = vi.fn()
vi.mock("@/lib/api/client", () => ({ api: { POST: (...args: unknown[]) => post(...args) }, unwrap: (p: Promise<unknown>) => p }))
const upload = vi.fn(async (...args: [field: string, file: File]) => args.length && `up-${upload.mock.calls.length}`)
vi.mock("../upload", () => ({ createUploader: () => upload }))

import { createLocalUploader, deliver, keepForLater, retryRefused, sendWaiting, waitingFor, type Waiting } from "../offline"

let n = 0
const item = (answers: Record<string, unknown>, slug = "form"): Waiting => {
  const id = `response-${++n}-0123456789`
  return { id, slug, body: { answers, offline: { id, version: 1, filledAt: 1 } } }
}
const offline = () => new ApiError(0, "NETWORK_ERROR", "offline")

beforeEach(async () => {
  post.mockReset()
  upload.mockClear()
  post.mockResolvedValue({})
  await sendWaiting()
  post.mockReset()
})

describe("responses waiting on the device", () => {
  it("uploads the files first, then sends their real ids", async () => {
    const local = await createLocalUploader("form")("photo", new File(["x"], "a.png"), () => {}, new AbortController().signal)
    expect(upload).not.toHaveBeenCalled()
    post.mockResolvedValue({})
    await deliver({ slug: "form", body: { answers: { photo: [local], name: "Ann" } } })
    expect(upload.mock.calls[0]![0]).toBe("photo")
    expect(post.mock.calls[0]![1].body.answers).toEqual({ photo: ["up-1"], name: "Ann" })
  })
  it("stays on the device while there is no internet, and leaves when it arrived", async () => {
    await keepForLater(item({ a: 1 }))
    await keepForLater(item({ a: 2 }))
    post.mockRejectedValue(offline())
    expect(await sendWaiting()).toBe(30_000)
    expect(post).toHaveBeenCalledTimes(1) // no use trying the second one
    expect(await waitingFor("form")).toHaveLength(2)
    post.mockResolvedValue({})
    expect(await sendWaiting()).toBeNull()
    expect(await waitingFor("form")).toHaveLength(0)
  })
  it("waits as long as the server asks", async () => {
    await keepForLater(item({ a: 1 }))
    post.mockRejectedValue(new ApiError(429, "TOO_MANY_REQUESTS", "slow down", [], 42))
    expect(await sendWaiting()).toBe(42_000)
    expect(await waitingFor("form")).toHaveLength(1)
  })
  it("keeps what the server refused, sends the rest, and tries again only when asked", async () => {
    await keepForLater(item({ a: 1 }))
    await keepForLater(item({ a: 2 }))
    post.mockRejectedValueOnce(new ApiError(410, "BAD_REQUEST", "closed")).mockResolvedValue({})
    expect(await sendWaiting()).toBeNull()
    expect((await waitingFor("form")).map((w) => w.refused)).toEqual([true])
    await sendWaiting()
    expect(post).toHaveBeenCalledTimes(2)
    await retryRefused("form", "new-proof")
    await sendWaiting()
    expect(post.mock.calls.at(-1)![1].body.accessToken).toBe("new-proof")
    expect(await waitingFor("form")).toHaveLength(0)
  })
})
