import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import { answerText } from "../answer-text"
import { computeLogic, resolveEnding } from "../engine"
import { pipe, plainLabel } from "../piping"
import { gradeQuiz } from "../quiz"
import { logicIssues } from "../validate"

const def: FormDefinition = {
  ...emptyDefinition("page0001"),
  pages: [{ id: "page0001", fieldIds: ["name", "seats", "plan"] }],
  fields: {
    name: { id: "name", type: "short_text", label: "Name" },
    seats: { id: "seats", type: "number", label: "Seats for {{name}}" },
    plan: { id: "plan", type: "single_choice", label: "Plan", options: [{ id: "basic", label: "Basic", value: 10 }, { id: "gold", label: "Gold", value: 25 }] },
  },
  variables: [{ id: "price", name: "Price", initial: 5, currency: "EUR" }],
  calculations: [
    { id: "calc0001", variableId: "price", op: "add", fromFieldId: "plan", match: "all", conditions: [] },
    { id: "calc0002", variableId: "price", op: "multiply", fromFieldId: "seats", match: "all", conditions: [] },
  ],
  endings: [
    { id: "end00001", title: "Big", match: "all", conditions: [{ fieldId: "price", op: "gte", value: 50 }] },
    { id: "end00002", title: "Small", match: "all", conditions: [{ fieldId: "price", op: "lt", value: 50 }] },
  ],
}

describe("calculations and endings", () => {
  it("runs the steps in order and picks the first matching ending", () => {
    const state = computeLogic(def, { seats: "3", plan: "gold" })
    expect(state.variables).toEqual({ price: 90 })
    expect(resolveEnding(def, state.scope)?.id).toBe("end00001")
    expect(resolveEnding(def, computeLogic(def, { seats: "1", plan: "basic" }).scope)?.id).toBe("end00002")
  })
  it("reports steps and endings that no longer make sense", () => {
    expect(logicIssues(def)).toEqual({})
    const broken = { ...def, calculations: [{ ...def.calculations[0]!, variableId: "gone" }], endings: [{ ...def.endings[0]!, conditions: [{ fieldId: "gone", op: "equals" as const, value: 1 }] }] }
    expect(Object.keys(logicIssues(broken)).sort()).toEqual(["calc0001", "end00001"])
  })
})

describe("piping", () => {
  it("fills answers, falls back, and leaves nothing behind", () => {
    const lookup = (id: string) => ({ name: "Ann" })[id]
    expect(pipe("Hi {{name}}, {{other|friend}}{{none}}", lookup)).toBe("Hi Ann, friend")
  })
  it("reads as question names in the builder", () => {
    expect(plainLabel(def, def.fields.seats!.label)).not.toContain("{{")
    expect(plainLabel(def, def.fields.seats!.label)).toContain("Name")
  })
})

describe("quiz", () => {
  const quiz = (points: number, ...correct: string[]) => ({ points, correct })
  it("marks exact sets, forgiving text and numbers; ignores unmarked questions", () => {
    const fields = [
      { id: "a", type: "multi_choice", quiz: quiz(2, "x", "y") },
      { id: "b", type: "short_text", quiz: quiz(1, "New York") },
      { id: "c", type: "number", quiz: quiz(1, "4") },
      { id: "d", type: "short_text" },
    ]
    expect(gradeQuiz(fields, { a: ["y", "x"], b: " new  york", c: "4.0" })).toMatchObject({ score: 4, max: 4, percent: 100 })
    expect(gradeQuiz(fields, { a: ["x"], b: "Rome" })).toMatchObject({ score: 0, max: 4, percent: 0 })
    expect(gradeQuiz([], {})).toMatchObject({ max: 0, percent: 0 })
  })
})

describe("answers as text", () => {
  const options = [{ id: "a", label: "Tea", value: 2.5 }, { id: "b", label: "Cake", value: 4 }]
  it("covers the structured question types", () => {
    expect(answerText({ type: "ranking", options }, ["b", "a"])).toBe("1. Cake; 2. Tea")
    expect(answerText({ type: "matrix", options, rows: [{ id: "r1", label: "Mon" }, { id: "r2", label: "Tue" }] }, { r1: "a", r2: ["a", "b"] })).toBe("Mon: Tea; Tue: Tea, Cake")
    expect(answerText({ type: "product_list", options, currency: "USD" }, { a: 2, b: 1 })).toBe("2 × Tea; 1 × Cake; Total $9.00")
    expect(answerText({ type: "address" }, { country: "Spain", line1: "Calle 1", city: "Madrid" })).toBe("Calle 1, Madrid, Spain")
    expect(answerText({ type: "signature" }, { kind: "typed", name: "Ann", signedAt: "2026-05-01T10:20:30.000Z" })).toBe("Ann (typed, 2026-05-01 10:20 UTC)")
  })
})
