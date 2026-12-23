// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import { FormRenderer } from "../form-renderer"
import { ThankYouScreen } from "../thank-you-screen"

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
})
afterEach(cleanup)

const def: FormDefinition = {
  ...emptyDefinition(),
  pages: [
    { id: "p1", fieldIds: ["name", "mail", "demo"] },
    { id: "p2", fieldIds: ["extra"] },
    { id: "p3", fieldIds: ["bye"] },
  ],
  fields: {
    name: { id: "name", type: "short_text", label: "Name", required: true },
    mail: { id: "mail", type: "email", label: "Email", required: true },
    demo: { id: "demo", type: "single_choice", label: "Demo?", required: true, options: [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }] },
    extra: { id: "extra", type: "short_text", label: "Extra" },
    bye: { id: "bye", type: "short_text", label: "Bye" },
  },
  logic: [{ id: "r1", match: "all", action: "jump", fromPageId: "p1", targetPageId: "p3", conditions: [{ fieldId: "demo", op: "equals", value: "no" }] }],
}
const alerts = () => screen.queryAllByRole("alert").map((e) => e.textContent)

describe("FormRenderer", () => {
  it("doesn't complain about a required question until Next, but checks what was typed", async () => {
    const user = userEvent.setup()
    render(<FormRenderer title="T" definition={def} />)
    await user.click(screen.getByLabelText(/Name/))
    await user.tab() // past an empty required question
    await user.type(screen.getByLabelText(/Email/), "nope")
    await user.tab()
    await waitFor(() => expect(alerts()).toHaveLength(1)) // only the malformed email

    await user.type(screen.getByLabelText(/Email/), "@example.com")
    await waitFor(() => expect(alerts()).toEqual([])) // cleared while correcting it

    await user.click(screen.getByRole("button", { name: "Next" }))
    await waitFor(() => expect(alerts()).toHaveLength(2)) // name and demo are still empty
  })

  it("names a group of options after its question", () => {
    render(<FormRenderer title="T" definition={def} />)
    expect(screen.getByRole("radiogroup", { name: /Demo\?/ })).toBeTruthy()
  })

  it("confirms the response when the thank-you screen only has a title", () => {
    render(<ThankYouScreen title="Small project" />)
    expect(screen.getByText("Your response has been recorded.")).toBeTruthy()
    cleanup()
    render(<ThankYouScreen title="Small project" message="Talk soon" />)
    expect(screen.queryByText("Your response has been recorded.")).toBeNull()
  })

  it("keeps a radio option chosen when it is clicked again", async () => {
    const user = userEvent.setup()
    render(<FormRenderer title="T" definition={def} />)
    const yes = screen.getAllByRole("radio")[0]!
    await user.click(yes)
    await user.click(yes)
    await user.dblClick(yes)
    await user.dblClick(screen.getByText("Yes"))
    expect(yes.getAttribute("aria-checked")).toBe("true")
  })

  it("names the page someone is on, also after a jump, and fills the bar with the answers", async () => {
    const user = userEvent.setup()
    render(<FormRenderer title="T" definition={def} />)
    const filled = () => Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"))
    expect(screen.getByText("Page 1 of 3")).toBeTruthy()
    expect(filled()).toBe(4) // never an empty bar
    await user.type(screen.getByLabelText(/Name/), "Ann")
    expect(filled()).toBe(11) // one of the three questions on the first of three pages
    await user.type(screen.getByLabelText(/Email/), "ann@example.com")
    await user.click(screen.getByText("No"))
    expect(filled()).toBe(33)
    await user.click(screen.getByRole("button", { name: "Next" }))
    await user.type(await screen.findByLabelText("Bye"), "x")
    expect(screen.getByText("Page 3 of 3")).toBeTruthy()
    expect(filled()).toBe(100)
  })

  it("asks before clearing answers", async () => {
    const user = userEvent.setup()
    const onDiscard = vi.fn()
    render(<FormRenderer title="T" definition={def} draftSaved onDiscardDraft={onDiscard} />)
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "Ann" } })
    await user.click(screen.getByRole("button", { name: "Start over" }))
    await user.click(screen.getByRole("button", { name: "Keep my answers" }))
    expect((screen.getByLabelText(/Name/) as HTMLInputElement).value).toBe("Ann")
    expect(onDiscard).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Start over" }))
    await user.click(screen.getByRole("button", { name: "Yes, clear them" }))
    expect((screen.getByLabelText(/Name/) as HTMLInputElement).value).toBe("")
    expect(onDiscard).toHaveBeenCalledOnce()
  })

  const short: FormDefinition = {
    ...emptyDefinition("page"),
    pages: [{ id: "page", fieldIds: ["name", "team"] }],
    fields: {
      name: { id: "name", type: "short_text", label: "Name", required: true },
      team: { id: "team", type: "short_text", label: "Team, {{name|you}}" },
    },
  }

  it("shows one question at a time and pipes earlier answers", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue({ title: "Done" })
    render(<FormRenderer title="T" definition={short} layout="focus" onSubmit={onSubmit} />)
    expect(screen.queryByLabelText(/Team/)).toBeNull()
    await user.type(screen.getByLabelText(/Name/), "Ann{Enter}")
    await user.type(await screen.findByLabelText("Team, Ann"), "Ops")
    await user.click(screen.getByRole("button", { name: "Submit" }))
    await screen.findByText("Done")
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({ name: "Ann", team: "Ops" })
  })

  it("starts from the link's answers, and a saved draft wins over them", async () => {
    render(<FormRenderer title="T" definition={short} initialValues={{ name: "Link", team: "Red" }} loadDraft={async () => ({ name: "Draft" })} onSubmit={vi.fn()} />)
    await waitFor(() => expect((screen.getByLabelText(/Name/) as HTMLInputElement).value).toBe("Draft"))
  })

  it("shows the quiz result", async () => {
    const user = userEvent.setup()
    const quiz = { score: 1, max: 2, percent: 50, passed: false, questions: [] }
    render(<FormRenderer title="T" definition={short} onSubmit={vi.fn().mockResolvedValue({ title: "Marked", quiz })} />)
    await user.type(screen.getByLabelText(/Name/), "Ann")
    await user.click(screen.getByRole("button", { name: "Submit" }))
    await screen.findByText("Marked")
    expect(document.body.textContent).toMatch(/1.*2/)
  })
})
