import { describe, expect, it } from "vitest"
import { pasteOptions, pastedLines } from "../lib/options"

const opts = (...labels: string[]) => labels.map((label, i) => ({ id: `option0${i}`, label }))
const labels = (list: { label: string }[]) => list.map((o) => o.label)

describe("pasting a list of options", () => {
  it("reads one option per non-empty line", () => {
    expect(pastedLines("Red\r\n\n  Blue \nBlack")).toEqual(["Red", "Blue", "Black"])
  })

  it("replaces untouched placeholders and keeps the first option's id", () => {
    const next = pasteOptions(opts("Option 1", "Option 2", "Option 3"), 0, ["Red", "Green"], { start: 8, end: 8 })
    expect(labels(next)).toEqual(["Red", "Green"])
    expect(next[0]!.id).toBe("option00")
  })

  it("keeps options the user wrote, and inserts below the current one", () => {
    expect(labels(pasteOptions(opts("Cyan", "", "Pink"), 1, ["Red", "Green"], { start: 0, end: 0 }))).toEqual(["Cyan", "Red", "Green", "Pink"])
  })

  it("replaces selected text instead of appending to it", () => {
    expect(labels(pasteOptions(opts("Cyan"), 0, ["Red", "Green"], { start: 0, end: 4 }))).toEqual(["Red", "Green"])
  })
})
