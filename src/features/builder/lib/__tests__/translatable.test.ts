import { describe, expect, it } from "vitest"
import { DEFAULT_SETTINGS, type FormDefinition } from "@/features/forms/types"
import { logicIssues } from "@/features/logic/validate"
import { duplicateField, emptyDefinition, removeField, removeVariable } from "../definition"
import { translatableTexts } from "../translatable"

const def: FormDefinition = {
  ...emptyDefinition("page"),
  pages: [{ id: "page", fieldIds: ["name", "grid", "hide"] }],
  fields: {
    name: { id: "name", type: "short_text", label: "Name", placeholder: "Ann", prefillKey: "name" },
    grid: { id: "grid", type: "matrix", label: "Rate", rows: [{ id: "row1", label: "Food" }], options: [{ id: "col1", label: "Good" }] },
    hide: { id: "hide", type: "hidden", label: "utm" },
  },
  variables: [{ id: "total", name: "Total", initial: 0 }],
  calculations: [{ id: "calc", variableId: "total", op: "add", fromFieldId: "grid", match: "all", conditions: [] }],
  endings: [{ id: "end1", title: "Bye", match: "all", conditions: [{ fieldId: "total", op: "gt", value: 1 }] }],
  languages: { default: "en", others: ["de"] },
  translations: { de: { "f.name.label": "Name (de)", "f.grid.r.row1": "Essen" } },
}

describe("texts to translate", () => {
  it("lists what respondents see, once, and no hidden fields", () => {
    const texts = translatableTexts({ title: "Survey", description: null, settings: { ...DEFAULT_SETTINGS, nextLabel: "Go on" } }, def).flatMap((g) => g.texts)
    const keys = texts.filter((t) => !t.builtIn).map((t) => t.key)
    expect(keys).toEqual(["form.title", "f.name.label", "f.name.placeholder", "f.grid.label", "f.grid.r.row1", "f.grid.o.col1", "settings.nextLabel", "e.end1.title"])
    // Buttons without a text of their own can get one, but nothing is missing without.
    expect(texts.filter((t) => t.builtIn).map((t) => t.key)).toEqual(["settings.submitLabel", "settings.backLabel"])
  })
})

describe("structure changes keep everything consistent", () => {
  it("removing a question drops its translations and the steps that read it", () => {
    const next = removeField(def, "grid")
    expect([next.calculations, next.translations.de]).toEqual([[], { "f.name.label": "Name (de)" }])
  })
  it("a duplicate gets its own translations and no link name", () => {
    const { def: next, newId } = duplicateField(def, "grid")!
    expect(next.translations.de![`f.${newId}.r.${next.fields[newId]!.rows![0]!.id}`]).toBe("Essen")
    const copy = duplicateField(def, "name")!
    expect(copy.def.fields[copy.newId]!.prefillKey).toBeUndefined()
  })
  it("removing a variable drops its steps, but an ending never loses its only condition", () => {
    const next = removeVariable(def, "total")
    expect([next.variables, next.calculations]).toEqual([[], []])
    expect(next.endings[0]!.conditions).toHaveLength(1) // without one, everybody would see it
    expect(Object.keys(logicIssues(next))).toEqual(["end1"])
  })
})
