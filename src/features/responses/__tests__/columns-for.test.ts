import { describe, expect, it } from "vitest"
import { columnsFor } from "../format"
import type { ResponseColumn } from "../types"

const column = (c: Partial<ResponseColumn>) => ({ type: "short_text", options: [], sensitive: false, ...c }) as ResponseColumn
const columns = [
  column({ fieldId: "name", label: "Name" }),
  column({ fieldId: "form_ending", label: "Ending", type: "dropdown", options: [{ id: "e1", label: "Thanks {Name}", template: "Thanks {{name|you}}" }] } as Partial<ResponseColumn>),
]
const ending = (answers: Record<string, unknown>) => columnsFor(columns, { form_ending: "e1", ...answers })[1]!.options[0]!.label

describe("the ending a respondent saw", () => {
  it("has their own answers", () => {
    expect(ending({ name: "Ann" })).toBe("Thanks Ann")
    expect(ending({})).toBe("Thanks you")
  })
  it("leaves other columns alone", () => expect(columnsFor(columns, { name: "Ann" })).toBe(columns))
})
