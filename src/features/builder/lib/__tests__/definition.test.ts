import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition, FormField } from "@/features/forms/types"
import { addField, addPage, duplicateField, moveField, nudgeField, orderedFields, removeField, removePage, updateField } from "../definition"

const f = (id: string, extra: Partial<FormField> = {}): FormField => ({ id, type: "short_text", label: id, ...extra })
const def = (): FormDefinition => ({
  ...emptyDefinition(),
  pages: [
    { id: "p1", fieldIds: ["a", "b"] },
    { id: "p2", fieldIds: ["c"] },
  ],
  fields: { a: f("a"), b: f("b"), c: f("c") },
  logic: [],
})
const layout = (d: FormDefinition) => d.pages.map((p) => p.fieldIds.join(""))

/** The invariant the server enforces: every field on exactly one page, ids match keys. */
function assertValid(d: FormDefinition) {
  const placed = d.pages.flatMap((p) => p.fieldIds)
  expect(new Set(placed).size).toBe(placed.length)
  expect(placed.sort()).toEqual(Object.keys(d.fields).sort())
  for (const [key, field] of Object.entries(d.fields)) expect(field.id).toBe(key)
  expect(d.pages.length).toBeGreaterThan(0)
}

describe("definition operations", () => {
  it("adds at a position and never mutates the input", () => {
    const before = def()
    const frozen = structuredClone(before)
    const after = addField(before, f("x"), { pageId: "p1", index: 1 })
    expect(layout(after)).toEqual(["axb", "c"])
    expect(before).toEqual(frozen)
    assertValid(after)
  })

  it("moves within and across pages", () => {
    expect(layout(moveField(def(), "a", { pageId: "p1", index: 1 }))).toEqual(["ba", "c"])
    const across = moveField(def(), "a", { pageId: "p2", index: 0 })
    expect(layout(across)).toEqual(["b", "ac"])
    assertValid(across)
    expect(layout(nudgeField(def(), "b", -1))).toEqual(["ba", "c"])
    expect(nudgeField(def(), "a", -1)).toEqual(def()) // already first
  })

  it("removes fields and drops undefined keys on update", () => {
    const removed = removeField(def(), "b")
    expect(layout(removed)).toEqual(["a", "c"])
    assertValid(removed)
    const updated = updateField(def(), "a", { label: "Name", placeholder: undefined, required: true })
    expect(updated.fields.a).toEqual({ id: "a", type: "short_text", label: "Name", required: true })
  })

  it("duplicates below the original with fresh ids and no lead mapping", () => {
    const base = updateField(def(), "a", { leadMapping: "email", options: [{ id: "o1", label: "X" }] })
    const result = duplicateField(base, "a")!
    expect(layout(result.def)[0]).toBe(`a${result.newId}b`)
    const copy = result.def.fields[result.newId]!
    expect(copy.leadMapping).toBeUndefined()
    expect(copy.options![0]!.id).not.toBe("o1")
    assertValid(result.def)
  })

  it("adds and removes page breaks, merging fields into the previous page", () => {
    const { def: withPage, pageId } = addPage(def(), "p1")
    expect(withPage.pages.map((p) => p.id)).toEqual(["p1", pageId, "p2"])
    expect(layout(removePage(def(), "p2"))).toEqual(["abc"])
    expect(layout(removePage(def(), "p1"))).toEqual(["abc"])
    const single: FormDefinition = emptyDefinition("p1")
    expect(removePage(single, "p1")).toBe(single) // never zero pages
  })

  it("lists fields in page order", () => {
    expect(orderedFields(moveField(def(), "c", { pageId: "p1", index: 0 })).map((x) => x.id)).toEqual(["c", "a", "b"])
  })
})

describe("logic stays consistent with the structure", () => {
  it("deleting a question removes rules and conditions that use it", () => {
    const withRules: FormDefinition = {
      ...def(),
      logic: [
        { id: "r1", match: "all", action: "show", targetFieldId: "b", conditions: [{ fieldId: "a", op: "is_not_empty" }] },
        { id: "r2", match: "any", action: "show", targetFieldId: "c", conditions: [{ fieldId: "a", op: "is_empty" }, { fieldId: "b", op: "is_empty" }] },
      ],
    }
    expect(removeField(withRules, "b").logic).toEqual([{ id: "r2", match: "any", action: "show", targetFieldId: "c", conditions: [{ fieldId: "a", op: "is_empty" }] }])
    expect(removeField(withRules, "a").logic).toEqual([{ id: "r2", match: "any", action: "show", targetFieldId: "c", conditions: [{ fieldId: "b", op: "is_empty" }] }])
  })

  it("removing a page drops jumps from or to it", () => {
    const withJump: FormDefinition = { ...def(), logic: [{ id: "r1", match: "all", action: "jump", fromPageId: "p1", targetPageId: "p2", conditions: [{ fieldId: "a", op: "is_empty" }] }] }
    expect(removePage(withJump, "p2").logic).toEqual([])
  })
})
