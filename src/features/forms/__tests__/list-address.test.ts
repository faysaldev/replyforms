import { expect, it } from "vitest"
import { formsListPath, rememberFormsList } from "../list-address"

it("goes back to the list someone came from, or the form's folder", () => {
  expect(formsListPath("acme", "f1")).toBe("/w/acme/forms?folder=f1")
  expect(formsListPath("acme", null)).toBe("/w/acme/forms")
  rememberFormsList("acme", "folder=f1&q=quiz")
  expect(formsListPath("acme", "f1")).toBe("/w/acme/forms?folder=f1&q=quiz")
  expect(formsListPath("acme", "f2")).toBe("/w/acme/forms?folder=f2") // opened another way, or moved
  expect(formsListPath("other", null)).toBe("/w/other/forms")
})
