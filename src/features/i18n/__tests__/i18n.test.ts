import { readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import { directionOf } from "../context"
import { LANGUAGES, pickLanguage } from "../languages"
import { localizeDefinition, translator } from "../localize"
import en from "../messages/en"

const holes = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort()

describe("built-in texts", () => {
  it("has a file for every language", () => {
    expect(readdirSync(new URL("../messages", import.meta.url)).map((f) => f.replace(".ts", "")).sort()).toEqual([...LANGUAGES].sort())
  })
  it.each(LANGUAGES)("%s has every text, with the same placeholders", async (language) => {
    const { default: texts } = (await import(`../messages/${language}.ts`)) as { default: typeof en }
    expect(Object.keys(texts).sort()).toEqual(Object.keys(en).sort())
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(texts[key].trim(), key).not.toBe("")
      expect(holes(texts[key]), key).toEqual(holes(en[key]))
    }
  })
})

describe("choosing a language", () => {
  const offered = { default: "en" as const, others: ["ar" as const, "de" as const] }
  it("prefers the link, then the browser, then the form's own", () => {
    expect(pickLanguage(offered, "de", "ar")).toBe("de")
    expect(pickLanguage(offered, "zz", "fr-FR,ar-EG;q=0.8,en;q=0.5")).toBe("ar")
    expect(pickLanguage(offered, null, "fr")).toBe("en")
    expect(pickLanguage(offered, null, null)).toBe("en")
  })
  it("knows right-to-left languages", () => {
    expect([directionOf("ar"), directionOf("en")]).toEqual(["rtl", "ltr"])
  })
})

describe("translated definition", () => {
  const def: FormDefinition = {
    ...emptyDefinition("page"),
    pages: [{ id: "page", title: "Start", fieldIds: ["pick"] }],
    fields: { pick: { id: "pick", type: "single_choice", label: "Colour?", options: [{ id: "red1", label: "Red" }, { id: "blu1", label: "Blue" }] } },
    endings: [{ id: "end1", title: "Thanks", match: "all", conditions: [] }],
    languages: { default: "en", others: ["de"] },
    translations: { de: { "f.pick.label": "Farbe?", "f.pick.o.red1": "Rot", "p.page.title": "Anfang", "e.end1.title": "Danke" } },
  }
  it("uses translations and keeps the original where one is missing", () => {
    const de = localizeDefinition(def, "de")
    expect([de.fields.pick!.label, de.fields.pick!.options!.map((o) => o.label), de.pages[0]!.title]).toEqual(["Farbe?", ["Rot", "Blue"], "Anfang"])
    expect(localizeDefinition(def, "en").fields.pick!.label).toBe("Colour?")
    expect(translator(def, "de")("form.title", "Survey")).toBe("Survey")
  })
})
