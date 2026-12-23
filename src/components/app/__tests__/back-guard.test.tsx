// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useUnsavedGuard } from "../unsaved-guard"

function Page({ dirty, onClose }: { dirty: boolean; onClose: (byBack: boolean) => void }) {
  return useUnsavedGuard(dirty, onClose).prompt
}
const onClose = vi.fn()
const back = () => act(async () => (window.history.back(), await new Promise((r) => setTimeout(r, 60))))

describe("Back with unsaved changes", () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  const openEditor = () => {
    window.history.pushState({}, "", "/list")
    window.history.pushState({}, "", "/editor")
  }

  it("asks and stays, then leaves after Discard", async () => {
    openEditor()
    render(<Page dirty onClose={onClose} />)
    await back()
    expect(window.location.pathname).toBe("/editor")
    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }))
    expect(onClose).not.toHaveBeenCalled()

    await back()
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }))
    expect(onClose).toHaveBeenCalledWith(true)
    await waitFor(() => expect(window.location.pathname).toBe("/list"))
  })

  it("goes back in one step once everything is saved", async () => {
    openEditor()
    const { rerender } = render(<Page dirty onClose={onClose} />)
    rerender(<Page dirty={false} onClose={onClose} />)
    await back()
    await waitFor(() => expect(window.location.pathname).toBe("/list"))
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })
})
