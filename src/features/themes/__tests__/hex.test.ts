import { describe, expect, it } from "vitest"
import { readHex } from "../theme-controls"

describe("readHex", () => {
  it("takes the usual ways to write a colour", () => {
    expect(readHex("#1A2B3C")).toBe("#1a2b3c")
    expect(readHex(" 1a2b3c ")).toBe("#1a2b3c")
    expect(readHex("#abc")).toBe("#aabbcc")
  })
  it("refuses the rest", () => {
    for (const text of ["", "red", "#12", "#1234", "#gggggg", "#1a2b3c4d"]) expect(readHex(text)).toBeNull()
  })
})
