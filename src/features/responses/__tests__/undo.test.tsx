// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { post, toast } = vi.hoisted(() => ({
  post: vi.fn(async () => ({ data: { success: true, data: { affected: 1 } }, response: { status: 200 } })),
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))
vi.mock("sonner", () => ({ toast }))
vi.mock("@/lib/api/client", async (original) => ({ ...(await original<object>()), api: { POST: post } }))

import { queryKeys } from "@/lib/query-keys"
import { useHiddenResponses, useResponseActions } from "../undo"

const row = { id: "r1", status: "COMPLETE" as const }
let qc: QueryClient
const setup = () =>
  renderHook(() => ({ hidden: useHiddenResponses(), actions: useResponseActions("f1") }), {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
  })
const message = () => toast.mock.calls.at(-1)![1] as { action: { onClick: () => void }; onAutoClose: () => void }

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient()
  qc.setQueryData(queryKeys.submissionCounts("f1"), { complete: 2, partial: 0, spam: 0 })
})

describe("deleting with undo", () => {
  it("hides at once and only deletes when the message goes away", async () => {
    const { result } = setup()
    act(() => result.current.actions.remove([row]))
    expect(result.current.hidden.has("r1")).toBe(true)
    expect(qc.getQueryData(queryKeys.submissionCounts("f1"))).toMatchObject({ complete: 1 })
    expect(post).not.toHaveBeenCalled()

    await act(async () => message().onAutoClose())
    expect(post).toHaveBeenCalledWith("/forms/{formId}/submissions/bulk", expect.objectContaining({ body: { ids: ["r1"], action: "delete" } }))
  })

  it("never deletes after Undo", async () => {
    const { result } = setup()
    act(() => result.current.actions.remove([row]))
    act(() => message().action.onClick())
    expect(result.current.hidden.has("r1")).toBe(false)
    await act(async () => message().onAutoClose())
    window.dispatchEvent(new Event("pagehide"))
    expect(post).not.toHaveBeenCalled()
  })

  it("finishes the delete when the page is closed", async () => {
    const { result } = setup()
    act(() => result.current.actions.remove([row]))
    await act(async () => void window.dispatchEvent(new Event("pagehide")))
    expect(post).toHaveBeenCalledOnce()
    expect(post).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ keepalive: true }))
  })
})
