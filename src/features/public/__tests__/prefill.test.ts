import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import { embedCode, prefilledLink } from "@/features/builder/lib/share"
import type { FormDefinition, FormField } from "@/features/forms/types"
import { valuesFromLink } from "../prefill"

const options = [{ id: "red1", label: "Red" }, { id: "blu1", label: "Blue, dark" }]
const fields: FormField[] = [
  { id: "src1", type: "hidden", label: "utm_source" },
  { id: "name", type: "short_text", label: "Name", prefillKey: "name" },
  { id: "one1", type: "dropdown", label: "One", options, prefillKey: "one" },
  { id: "many", type: "multi_choice", label: "Many", options, prefillKey: "many" },
  { id: "nps1", type: "nps", label: "NPS", prefillKey: "nps" },
  { id: "num1", type: "number", label: "Number", prefillKey: "num" },
  { id: "date", type: "date", label: "Date", prefillKey: "date" },
  { id: "priv", type: "short_text", label: "Private" },
]
const def: FormDefinition = {
  ...emptyDefinition("page"),
  pages: [{ id: "page", fieldIds: fields.map((f) => f.id) }],
  fields: Object.fromEntries(fields.map((f) => [f.id, f])),
  languages: { default: "en", others: ["de"] },
  translations: { de: { "f.one1.o.red1": "Rot" } },
}
const read = (query: string) => valuesFromLink(def, new URLSearchParams(query))

describe("answers from the link", () => {
  it("fills hidden fields and questions with a link name, nothing else", () => {
    expect(read("utm_source=mail&name=Ann&Private=x&priv=x")).toEqual({ hidden: { src1: "mail" }, visible: { name: "Ann" } })
  })
  it("matches options by id or by label in any language", () => {
    expect(read("one=red").visible).toEqual({ one1: "red1" })
    expect(read("one=Rot").visible).toEqual({ one1: "red1" })
    expect(read("many=red1,blu1").visible).toEqual({ many: ["red1", "blu1"] })
    expect(read("many=Blue, dark").visible).toEqual({ many: ["blu1"] })
  })
  it("ignores values that don't fit", () => {
    expect(read("one=green&many=x&nps=11&num=abc&date=tomorrow&name=").visible).toEqual({})
    expect(read("nps=0&num=5&date=2026-05-01").visible).toEqual({ nps1: 0, num1: "5", date: "2026-05-01" })
  })
  it("reads back what Share → Prefilled link builds", () => {
    const link = prefilledLink("https://x.test/f/a", def, { name: "Ann & Bo", one1: "blu1", src1: "ad" }, "de")
    const params = new URL(link).searchParams
    expect(params.get("lang")).toBe("de")
    expect(valuesFromLink(def, params)).toEqual({ hidden: { src1: "ad" }, visible: { name: "Ann & Bo", one1: "blu1" } })
  })
})

describe("embed code", () => {
  it("escapes the form's title and the button text", () => {
    const code = embedCode("tab", { origin: "https://x.test", slug: "abc", title: 'A "b" <i>', side: "left", label: "<b>" })
    expect(code).toContain('data-title="A &quot;b&quot; &lt;i>"')
    expect(code).toContain('data-side="left" data-label="&lt;b>"')
  })
})
