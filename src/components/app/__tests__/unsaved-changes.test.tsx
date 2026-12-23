// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { UnsavedChanges, useReportUnsaved } from "../unsaved-changes"

const push = vi.fn()
const router = { push }
vi.mock("next/navigation", () => ({ useRouter: () => router }))

function Form() {
  const [text, setText] = useState("")
  useReportUnsaved(text !== "")
  return <input aria-label="Server" value={text} onChange={(e) => setText(e.target.value)} />
}
const go = vi.fn()
const open = () =>
  render(
    <>
      <a href="/elsewhere/page">Forms</a>
      <UnsavedChanges>
        {(guard) => (
          <>
            <button onClick={() => guard(go)}>Other tab</button>
            <Form />
          </>
        )}
      </UnsavedChanges>
    </>,
  )
const server = () => screen.getByLabelText("Server") as HTMLInputElement

describe("unsaved changes on a page", () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("lets you go when nothing was changed", async () => {
    open()
    await userEvent.click(screen.getByText("Other tab"))
    expect(go).toHaveBeenCalledOnce()
  })

  it("asks before another tab, and keeps the text on Keep editing", async () => {
    open()
    await userEvent.type(server(), "smtp")
    await userEvent.click(screen.getByText("Other tab"))
    expect(go).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }))
    expect(server().value).toBe("smtp")
  })

  it("asks before a link anywhere on the page, and starts afresh after Discard", async () => {
    open()
    await userEvent.type(server(), "smtp")
    await userEvent.click(screen.getByText("Forms"))
    expect(push).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }))
    expect(push).toHaveBeenCalledWith("/elsewhere/page")
    expect(server().value).toBe("")
  })
})
