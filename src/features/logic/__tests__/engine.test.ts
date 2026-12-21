import { describe, expect, it } from "vitest"
import type { LogicRule } from "@/features/forms/types"
import { computeLogic, conditionMet, nextPageIndex, type LogicDefinition } from "../engine"

// Same fixtures and expectations as the server's forms.logic.test.ts: both engines must agree.
const form = (logic: LogicRule[] = []): LogicDefinition => ({
  pages: [
    { id: "page0001", fieldIds: ["role0001", "year0001", "othr0001"] },
    { id: "page0002", fieldIds: ["port0001", "note0001"] },
    { id: "page0003", fieldIds: ["refr0001"] },
  ],
  fields: {
    role0001: { id: "role0001", type: "single_choice", required: true },
    year0001: { id: "year0001", type: "number" },
    othr0001: { id: "othr0001", type: "short_text", required: true },
    port0001: { id: "port0001", type: "url" },
    note0001: { id: "note0001", type: "long_text" },
    refr0001: { id: "refr0001", type: "short_text" },
  },
  logic,
})
const showOther: LogicRule = { id: "rule0001", match: "all", action: "show", targetFieldId: "othr0001", conditions: [{ fieldId: "role0001", op: "equals", value: "othr" }] }
const requirePortfolio: LogicRule = { id: "rule0002", match: "all", action: "require", targetFieldId: "port0001", conditions: [{ fieldId: "role0001", op: "equals", value: "dsgn" }] }
const studentsSkip: LogicRule = { id: "rule0003", match: "all", action: "jump", fromPageId: "page0001", targetPageId: "page0003", conditions: [{ fieldId: "role0001", op: "equals", value: "stud" }] }
const seniorsEnd: LogicRule = { id: "rule0004", match: "any", action: "jump", fromPageId: "page0002", targetPageId: "end", conditions: [{ fieldId: "year0001", op: "gte", value: 10 }, { fieldId: "note0001", op: "contains", value: "vip" }] }
const hideNotes: LogicRule = { id: "rule0005", match: "all", action: "hide", targetFieldId: "note0001", conditions: [{ fieldId: "role0001", op: "equals", value: "stud" }] }

describe("client logic engine (parity with the server)", () => {
  const c = (op: string, value: unknown, answer: unknown) => conditionMet({ fieldId: "f", op: op as never, value: value as never }, { f: answer })

  it("evaluates conditions the same way", () => {
    expect([c("equals", "Hello", " hello "), c("contains", "VIP", "a vip client"), c("is_empty", undefined, [])]).toEqual([true, true, true])
    expect([c("gt", 5, "6"), c("lte", "10", "10"), c("gt", 0, ""), c("gt", "2026-01-01", "2026-06-30")]).toEqual([true, true, false, true])
    expect([c("contains", "red", ["blue", "red"]), c("is_not_empty", undefined, true)]).toEqual([true, true])
  })

  it("show / require / jump / cascade", () => {
    expect(computeLogic(form([showOther]), { role0001: "othr" }).visible.has("othr0001")).toBe(true)
    expect(computeLogic(form([showOther]), { role0001: "dsgn" }).visible.has("othr0001")).toBe(false)
    expect(computeLogic(form([requirePortfolio]), { role0001: "dsgn" }).required.has("port0001")).toBe(true)
    expect(computeLogic(form([studentsSkip, seniorsEnd]), { role0001: "stud" }).path).toEqual(["page0001", "page0003"])
    expect(computeLogic(form([studentsSkip, seniorsEnd]), { role0001: "dsgn", year0001: 12 }).path).toEqual(["page0001", "page0002"])
    const cascade = computeLogic(form([hideNotes, seniorsEnd]), { role0001: "stud", note0001: "vip" })
    expect(cascade.path).toEqual(["page0001", "page0002", "page0003"])
    const backwards = form([{ ...studentsSkip, fromPageId: "page0003", targetPageId: "page0001" }])
    expect(nextPageIndex(backwards, { role0001: "stud" }, 2)).toBe("end")
  })
})
