// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeAll, describe, expect, it } from "vitest"
import { guardDom } from "@/lib/dom-guard"
import { SubmitButton } from "../submit-button"

/** What page translators do: every text gets wrapped in, or replaced by, a <font>. */
function translate(replace: boolean) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walker.nextNode()) texts.push(walker.currentNode as Text)
  for (const text of texts) {
    const font = document.createElement("font")
    text.replaceWith(font)
    font.append(replace ? `[${text.data}]` : text)
  }
}

const Status = ({ saved }: { saved: boolean }) => (
  <p>
    {saved ? "Saved" : <b>Not saved</b>}
    {saved && " just now"}
  </p>
)

beforeAll(() => guardDom())
afterEach(cleanup)

describe.each([
  ["wrapped", false],
  ["replaced", true],
])("a page whose text was %s by an extension", (_name, replace) => {
  it("shows the spinner of a save button", () => {
    const { rerender } = render(<SubmitButton>Save</SubmitButton>)
    act(() => translate(replace))
    rerender(<SubmitButton pending>Save</SubmitButton>)
    expect(screen.getByRole("button").getAttribute("aria-busy")).toBe("true")
    expect(screen.getByRole("button").textContent).toContain("Save")
    rerender(<SubmitButton>Save</SubmitButton>)
  })
  it("swaps and removes text", () => {
    const { rerender, container } = render(<Status saved />)
    act(() => translate(replace))
    rerender(<Status saved={false} />)
    expect(container.textContent).toContain("Not saved")
    if (!replace) expect(container.textContent).toBe("Not saved")
  })
})

it("still refuses nothing it did before: normal moves are untouched", () => {
  const list = document.createElement("ul")
  const [a, b] = [document.createElement("li"), document.createElement("li")]
  list.append(a!)
  list.insertBefore(b!, a!)
  expect([...list.children]).toEqual([b, a])
  list.removeChild(b!)
  expect([...list.children]).toEqual([a])
})
