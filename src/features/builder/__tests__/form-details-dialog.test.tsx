// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { Form } from "@/features/forms/types"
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
  settings: { notifyOnSubmit: true, savePartials: false, autoresponder: { enabled: false, subject: "Thanks", message: "Hi", includeAnswers: false }, access: { onePerPerson: false }, verifyEmail: { enabled: false }, allowResume: false, tracking: { askConsent: true }, share: { imageFileId: null, noIndex: false } },
  hasPassword: false,
  schema: emptyDefinition("p1"),
} as unknown as Form

function open() {
  const onOpenChange = vi.fn()
  const store = createBuilderStore(form.schema, 0, "")
  const ctx = { form, readOnly: false, readOnlyReason: null, flush: async () => {}, insertField: () => {}, insertPage: () => {}, dropIndicator: null, insertingDrag: false }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BuilderStoreContext.Provider value={store}>
        <BuilderContext.Provider value={ctx}>
          <FormDetailsDialog open onOpenChange={onOpenChange} />
        </BuilderContext.Provider>
      </BuilderStoreContext.Provider>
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
    expect(screen.getByRole("tab", { name: /Details.*unsaved changes/ })).toBeTruthy()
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
