import { describe, expect, it } from "vitest"
import type { FormDefinition } from "@/features/forms/types"
import { formProblems, stillWrong } from "../lib/issues"

const def = (pages: { id: string; fieldIds: string[] }[]) =>
  ({ pages, fields: Object.fromEntries(pages.flatMap((p) => p.fieldIds).map((id) => [id, { id, type: "short_text" }])), logic: [], variables: [], calculations: [], endings: [] }) as unknown as FormDefinition

describe("publish problems", () => {
  const issues = { "page:p2": ["Page 2 is empty"], q1: ["Label is required"] }

  it("forgets an empty page once it has a question or is gone", () => {
    const empty = def([{ id: "p1", fieldIds: ["q1"] }, { id: "p2", fieldIds: [] }])
    expect(stillWrong(issues, empty)).toBe(issues)
    expect(formProblems(issues, empty)).toEqual(["Page 2 is empty"])
    expect(stillWrong(issues, def([{ id: "p1", fieldIds: ["q1"] }, { id: "p2", fieldIds: ["q2"] }]))).toEqual({ q1: issues.q1 })
    expect(stillWrong(issues, def([{ id: "p1", fieldIds: ["q1"] }]))).toEqual({ q1: issues.q1 })
  })
  it("forgets a question that was deleted", () => {
    expect(stillWrong(issues, def([{ id: "p1", fieldIds: ["q3"] }, { id: "p2", fieldIds: [] }]))).toEqual({ "page:p2": issues["page:p2"] })
  })
  it("numbers pages as they are now", () => {
    expect(formProblems(issues, def([{ id: "p2", fieldIds: [] }, { id: "p1", fieldIds: ["q1"] }]))).toEqual(["Page 1 is empty"])
  })
})
