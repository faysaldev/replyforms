import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import { progressPercent } from "@/features/renderer/progress"
import { describeCounts, moveCounts } from "@/features/responses/counts"
import { emailTokens } from "../components/token-picker"
import { firstSteps } from "../lib/first-steps"

const many = Array.from({ length: 15 }, (_, i) => `q${i}`)
const def: FormDefinition = {
  ...emptyDefinition(),
  pages: [{ id: "p1", fieldIds: ["head", ...many, "secret", "cv"] }],
  fields: {
    head: { id: "head", type: "heading", label: "Welcome" },
    ...Object.fromEntries(many.map((id) => [id, { id, type: "short_text" as const, label: id }])),
    secret: { id: "secret", type: "phone", label: "Phone", sensitive: true },
    cv: { id: "cv", type: "file_upload", label: "CV" },
  },
  logic: [],
}

describe("confirmation email chips", () => {
  const tokens = emailTokens(def)
  it("offers every question, not just the first 12, and no headings", () => {
    expect(tokens.map((t) => t.id)).toEqual([...many, "secret", "cv"])
  })
  it("explains why sensitive and file questions can't be used", () => {
    expect(tokens.filter((t) => t.blocked).map((t) => t.id)).toEqual(["secret", "cv"])
  })
})

describe("first steps", () => {
  it("follows the form itself", () => {
    const done = (d: FormDefinition, publishedVersion: number | null, shared: boolean) =>
      firstSteps(d, { publishedVersion }, { designed: false, shared }).filter((s) => s.done).map((s) => s.id)
    const onlyHeading: FormDefinition = { ...emptyDefinition(), pages: [{ id: "p1", fieldIds: ["head"] }], fields: { head: def.fields.head! }, logic: [] }
    expect(done(onlyHeading, null, false)).toEqual([])
    expect(done(def, 1, true)).toEqual(["questions", "publish", "share"])
  })
})

describe("progress", () => {
  it("only moves forward when pages are skipped", () => {
    expect([0, 1, 3].map((page) => progressPercent(page, 4))).toEqual([0, 25, 75])
    expect(progressPercent(0, 1)).toBe(0)
  })
})

describe("response counts", () => {
  it("spells out what a form holds", () => {
    expect(describeCounts({ complete: 3, partial: 1, spam: 0, test: 0 })).toBe("3 responses, 1 unfinished")
    expect(describeCounts({ complete: 1, partial: 0, spam: 2, test: 0 })).toBe("1 response, 2 spam")
  })
  it("follows moves and deletions", () => {
    const start = { complete: 3, partial: 1, spam: 0, test: 0 }
    expect(moveCounts(start, ["COMPLETE", "COMPLETE"], "SPAM")).toEqual({ complete: 1, partial: 1, spam: 2, test: 0 })
    expect(moveCounts(start, ["COMPLETE", "PARTIAL"], null)).toEqual({ complete: 2, partial: 0, spam: 0, test: 0 })
  })
})
