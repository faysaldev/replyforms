// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useRef, useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { FormDefinition } from "@/features/forms/types"
import { TokenTextarea, type TokenBox } from "../components/token-input"

const def = { fields: { name: { id: "name", type: "short_text", label: "Your name" } }, variables: [] } as unknown as Pick<FormDefinition, "fields" | "variables">
const onChange = vi.fn()

function Box({ start, maxLength }: { start: string; maxLength?: number }) {
  const [value, setValue] = useState(start)
  const box = useRef<TokenBox>(null)
  return (
    <>
      <label htmlFor="t">Title</label>
      <TokenTextarea ref={box} id="t" def={def} tokens={[]} value={value} maxLength={maxLength} onChange={(v) => (onChange(v), setValue(v))} />
      <button onClick={() => box.current?.insert("name")}>Insert name</button>
      <button onClick={() => setValue("From outside {{gone}}")}>Replace</button>
    </>
  )
}
const box = () => screen.getByRole("textbox", { name: "Title" })
const text = () => box().textContent!.replaceAll("\u200B", "")
const caretToEnd = () => {
  box().focus()
  getSelection()!.selectAllChildren(box())
  getSelection()!.collapseToEnd()
}
/** jsdom has the event but doesn't edit by itself, which is fine for what the box does itself. */
const press = (inputType: string) => act(() => void box().dispatchEvent(new InputEvent("beforeinput", { inputType, bubbles: true, cancelable: true })))

describe("text with inserted answers", () => {
  afterEach(() => {
    cleanup()
    onChange.mockClear()
  })

  it("shows names, never {{ids}}", () => {
    render(<Box start="Well done, {{name|friend}}! {{percent}} {{gone}}" />)
    expect(text()).toBe("Well done, Your name (or “friend”)! Quiz score in % Removed question")
  })

  it("inserts a chip at the end and removes it with one Backspace", async () => {
    render(<Box start="Hi " />)
    await userEvent.click(screen.getByText("Insert name"))
    expect(onChange).toHaveBeenLastCalledWith("Hi {{name}}")
    expect(text()).toBe("Hi Your name")
    press("deleteContentBackward")
    expect(onChange).toHaveBeenLastCalledWith("Hi ")
  })

  it("undoes and redoes", async () => {
    render(<Box start="Hi " />)
    await userEvent.click(screen.getByText("Insert name"))
    fireEvent.keyDown(box(), { key: "z", ctrlKey: true })
    expect(onChange).toHaveBeenLastCalledWith("Hi ")
    fireEvent.keyDown(box(), { key: "z", ctrlKey: true, shiftKey: true })
    expect(onChange).toHaveBeenLastCalledWith("Hi {{name}}")
  })

  it("starts a new line, and keeps the text as it was around it", () => {
    render(<Box start="Hi {{name}}" />)
    caretToEnd()
    press("insertParagraph")
    expect(onChange).toHaveBeenLastCalledWith("Hi {{name}}\n")
    press("insertParagraph")
    expect(onChange).toHaveBeenLastCalledWith("Hi {{name}}\n\n")
  })

  it("copies an inserted answer as its token, so it can be pasted into another text", () => {
    render(<Box start="Hi {{name|you}}!" />)
    box().focus()
    getSelection()!.selectAllChildren(box())
    const setData = vi.fn()
    fireEvent.copy(box(), { clipboardData: { setData } })
    expect(setData).toHaveBeenCalledWith("text/plain", "Hi {{name|you}}!")
  })

  it("never cuts a token to fit", async () => {
    render(<Box start="Hello" maxLength={8} />)
    await userEvent.click(screen.getByText("Insert name"))
    expect(onChange).not.toHaveBeenCalled()
  })

  it("follows a change from outside", async () => {
    render(<Box start="Hi {{name}}" />)
    await userEvent.click(screen.getByText("Replace"))
    expect(text()).toBe("From outside Removed question")
  })
})
