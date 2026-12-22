import { describe, expect, it } from "vitest"
import type { FormField } from "@/features/forms/types"
import { answerSchema, answersSchema } from "../answer-schema"

const f = (type: FormField["type"], extra: Partial<FormField> = {}): FormField => ({ id: "q1", type, label: "Q", ...extra })
const ok = (field: FormField, value: unknown) => answerSchema(field)!.safeParse(value).success

describe("answer schema", () => {
  it("treats empty text as unanswered", () => {
    expect(ok(f("short_text"), "")).toBe(true)
    expect(ok(f("short_text", { required: true }), "   ")).toBe(false)
    expect(ok(f("email"), "")).toBe(true)
    expect(ok(f("email"), "not-an-email")).toBe(false)
    expect(ok(f("email", { required: true }), "a@b.co")).toBe(true)
  })

  it("applies length, number and range rules", () => {
    const text = f("short_text", { validation: { minLength: 3, maxLength: 5 } })
    expect([ok(text, "ab"), ok(text, "abcd"), ok(text, "abcdef")]).toEqual([false, true, false])
    const num = f("number", { validation: { min: 1, max: 10 } })
    expect([ok(num, "0"), ok(num, "5.5"), ok(num, "11"), ok(num, "abc"), ok(num, "")]).toEqual([false, true, false, false, true])
  })

  it("validates choices against real option ids and selection counts", () => {
    const choice = f("single_choice", { required: true, options: [{ id: "a1b2", label: "A" }] })
    expect([ok(choice, "a1b2"), ok(choice, "zzzz"), ok(choice, "")]).toEqual([true, false, false])
    const multi = f("multi_select", { required: true, validation: { maxSelections: 2 } })
    expect([ok(multi, []), ok(multi, ["x"]), ok(multi, ["x", "y", "z"])]).toEqual([false, true, false])
  })

  it("requires ticking a required consent box and a rating when required", () => {
    expect(ok(f("consent", { required: true }), false)).toBe(false)
    expect(ok(f("consent", { required: true }), true)).toBe(true)
    expect(ok(f("rating", { required: true }), undefined)).toBe(false)
    expect(ok(f("rating"), undefined)).toBe(true)
  })

  it("skips layout and hidden fields", () => {
    const shape = answersSchema([f("heading"), f("hidden", { id: "h1" } as Partial<FormField>), f("short_text", { id: "t1" } as Partial<FormField>)]).shape
    expect(Object.keys(shape)).toEqual(["t1"])
  })

  it("checks the structured question types as a whole", () => {
    const options = [{ id: "a1b2", label: "A" }, { id: "c3d4", label: "B" }]
    const rows = [{ id: "row1", label: "1" }, { id: "row2", label: "2" }]
    const ranking = f("ranking", { required: true, options })
    expect([ok(ranking, ["a1b2"]), ok(ranking, ["c3d4", "a1b2"]), ok(ranking, undefined)]).toEqual([false, true, false])
    const matrix = f("matrix", { required: true, options, rows })
    expect([ok(matrix, { row1: "a1b2" }), ok(matrix, { row1: "a1b2", row2: "c3d4" })]).toEqual([false, true])
    const address = f("address")
    expect([ok(address, {}), ok(address, { line1: "x" }), ok(address, { line1: "x", city: "y", country: "z" })]).toEqual([true, false, true])
    const signature = f("signature", { required: true })
    expect([ok(signature, undefined), ok(signature, { kind: "typed", name: " " }), ok(signature, { kind: "typed", name: "Ann" })]).toEqual([false, false, true])
    const nps = f("nps", { required: true })
    expect([ok(nps, 0), ok(nps, undefined)]).toEqual([true, false]) // 0 is an answer
  })
})
