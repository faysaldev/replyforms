// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import { DEFAULT_SETTINGS, type Form } from "@/features/forms/types"
import { WorkspaceContext, type WorkspaceContextValue } from "@/features/workspaces/context"
import { FormDetailsDialog } from "../components/form-details-dialog"
import { BuilderContext } from "../context"
import { BuilderStoreContext, createBuilderStore } from "../store"

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
})
afterEach(cleanup)

const form = {
  id: "f1",
  title: "My form",
  type: "Other",
  description: "",
  settings: { ...DEFAULT_SETTINGS, notifyOnSubmit: true },
  hasPassword: false,
  schema: emptyDefinition("p1"),
} as unknown as Form

function open() {
  const onOpenChange = vi.fn()
  const store = createBuilderStore(form.schema, 0, "")
  const ctx = { form, readOnly: false, readOnlyReason: null, flush: async () => {}, insertField: () => {}, insertPage: () => {}, dropIndicator: null, insertingDrag: false }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkspaceContext value={{ workspace: { id: "w1", slug: "w" }, workspaces: [], can: () => true } as unknown as WorkspaceContextValue}>
        <BuilderStoreContext.Provider value={store}>
          <BuilderContext.Provider value={ctx}>
            <FormDetailsDialog open onOpenChange={onOpenChange} />
          </BuilderContext.Provider>
        </BuilderStoreContext.Provider>
      </WorkspaceContext>
    </QueryClientProvider>,
  )
  return onOpenChange
}
const title = () => screen.getByLabelText("Title") as HTMLInputElement

describe("form settings", () => {
  it("keeps unsaved edits when switching tabs, and marks the tab", async () => {
    const user = userEvent.setup()
    open()
    await user.type(title(), " edited")
    await user.click(screen.getByRole("tab", { name: "After submit" }))
    expect(screen.getByRole("tab", { name: /Details.*not saved yet/ })).toBeTruthy()
    await user.click(screen.getByRole("tab", { name: /Details/ }))
    expect(title().value).toBe("My form edited")
  })

  it("asks before closing with unsaved edits, and closes straight away without any", async () => {
    const user = userEvent.setup()
    const onOpenChange = open()
    await user.type(title(), "!")
    await user.keyboard("{Escape}")
    expect(onOpenChange).not.toHaveBeenCalled()
    await user.click(await screen.findByRole("button", { name: "Keep editing" }))
    expect(title().value).toBe("My form!")
    await user.keyboard("{Escape}")
    await user.click(await screen.findByRole("button", { name: "Discard changes" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)

    cleanup()
    const second = open()
    await user.keyboard("{Escape}")
    expect(second).toHaveBeenCalledWith(false)
  })
})
