// @vitest-environment jsdom
import { expect, it } from "vitest"
import { attemptIdFor, endAttempt } from "../tracking"

it("keeps one id per attempt and starts a new one after a submit", () => {
  const first = attemptIdFor("form-a")
  expect(attemptIdFor("form-a")).toBe(first) // refresh
  expect(attemptIdFor("form-b")).not.toBe(first)
  endAttempt("form-a")
  expect(attemptIdFor("form-a")).not.toBe(first)
})
