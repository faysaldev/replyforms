// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"
import WorkspaceError from "@/app/w/[workspace]/error"

afterEach(cleanup)

it("draws the screen again by itself, once, when the page was changed from outside", () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const retry = vi.fn()
  const error = () => new DOMException("not a child", "NotFoundError")
  const { rerender } = render(<WorkspaceError error={error()} retry={retry} />)
  expect(retry).toHaveBeenCalledTimes(1)
  rerender(<WorkspaceError error={error()} retry={retry} />)
  expect(retry).toHaveBeenCalledTimes(1)
})

it("explains a crash without showing its details, and can retry", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const retry = vi.fn()
  render(<WorkspaceError error={new Error("secret internals")} retry={retry} />)
  expect(screen.getByRole("alert").textContent).toContain("This page ran into a problem")
  expect(screen.queryByText(/secret internals/)).toBeNull()
  await userEvent.click(screen.getByRole("button", { name: "Try again" }))
  expect(retry).toHaveBeenCalledOnce()
})
