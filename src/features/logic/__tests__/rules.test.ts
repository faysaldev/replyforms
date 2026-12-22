import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition, LogicRule } from "@/features/forms/types"
import { ruleFieldIds, ruleSentence } from "../sentence"
import { logicIssues } from "../validate"

const def = (...logic: LogicRule[]): FormDefinition => ({
  ...emptyDefinition(),
  pages: [
    { id: "p1", fieldIds: ["role", "size"] },
    { id: "p2", title: "About you", fieldIds: ["company", "intro"] },
    { id: "p3", fieldIds: ["notes"] },
  ],
  fields: {
    role: { id: "role", type: "dropdown", label: "Role", options: [{ id: "mgr", label: "Manager" }, { id: "dev", label: "Developer" }] },
    size: { id: "size", type: "number", label: "Team size" },
    company: { id: "company", type: "short_text", label: "Company" },
    intro: { id: "intro", type: "heading", label: "Intro" },
    notes: { id: "notes", type: "long_text", label: "Notes" },
  },
  logic,
})
const show: LogicRule = { id: "r1", match: "all", action: "show", targetFieldId: "company", conditions: [{ fieldId: "role", op: "equals", value: "mgr" }, { fieldId: "size", op: "gte", value: 5 }] }
const jump: LogicRule = { id: "r2", match: "any", action: "jump", fromPageId: "p1", targetPageId: "end", conditions: [{ fieldId: "size", op: "is_empty" }] }

describe("rules as sentences", () => {
  it("reads like plain English", () => {
    expect(ruleSentence(def(), show)).toBe("Show “Company” when “Role” is “Manager” and “Team size” is at least 5.")
    expect(ruleSentence(def(), jump)).toBe("After page 1, go to the end of the form when “Team size” is empty.")
    expect(ruleSentence(def(), { ...jump, targetPageId: "p2" })).toContain("go to “About you” when")
  })
  it("says what is still missing", () => {
    expect(ruleSentence(def(), { ...show, targetFieldId: undefined, conditions: [{ fieldId: "role", op: "equals" }] })).toBe("Show (choose a question) when “Role” is (choose a value).")
  })
  it("lists the questions a rule touches once each", () => {
    expect(ruleFieldIds({ ...show, conditions: [...show.conditions, show.conditions[0]!] })).toEqual(["role", "size", "company"])
  })
})

describe("early warnings (same rules as the server)", () => {
  const problems = (rule: LogicRule) => logicIssues(def(rule))[rule.id]
  it("accepts correct rules", () => {
    expect(logicIssues(def(show, jump))).toEqual({})
  })
  it("catches each mistake", () => {
    expect(problems({ ...show, conditions: [{ fieldId: "role", op: "equals" }] })).toEqual(["A condition is missing its value"])
    expect(problems({ ...show, conditions: [{ fieldId: "role", op: "equals", value: "gone" }] })).toEqual(["A condition uses an option that no longer exists"])
    expect(problems({ ...show, conditions: [{ fieldId: "gone", op: "is_empty" }] })).toContain("A condition uses a question that no longer exists")
    expect(problems({ ...show, targetFieldId: "role" })).toEqual(["Conditions can only check questions that come before the one they affect"])
    expect(problems({ ...show, action: "require", targetFieldId: "intro" })).toEqual(["Only questions can be made required"])
    expect(problems({ ...show, targetFieldId: undefined })).toEqual(["Choose the question this rule affects"])
    expect(problems({ ...jump, fromPageId: "p2", targetPageId: "p1" })).toEqual(["Jumps can only go forward"])
    expect(problems({ ...jump, conditions: [{ fieldId: "notes", op: "is_empty" }] })).toEqual(["A jump can only check questions on its page or earlier"])
  })
})
