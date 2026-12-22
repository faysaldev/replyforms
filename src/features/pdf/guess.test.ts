import { describe, expect, it } from "vitest"
import { emptyDefinition } from "@/features/builder/lib/definition"
import type { FormDefinition } from "@/features/forms/types"
import { guessMapping } from "./guess"

const def: FormDefinition = {
  ...emptyDefinition("p1"),
  pages: [{ id: "p1", fieldIds: ["name", "mail", "plan"] }],
  fields: {
    name: { id: "name", type: "short_text", label: "Your full name" },
    mail: { id: "mail", type: "email", label: "Email address" },
    plan: {
      id: "plan",
      type: "single_choice",
      label: "Plan",
      options: [
        { id: "o1", label: "Basic" },
        { id: "o2", label: "Pro" },
      ],
    },
  },
}
const text = (name: string) => ({ name, kind: "text" as const, options: [] })

describe("matching PDF boxes to questions", () => {
  it("goes by name, also in camelCase", () => {
    expect(guessMapping(def, [text("FullName"), text("email_address"), text("Signature of witness")])).toEqual({ FullName: "name", email_address: "mail" })
  })
  it("matches a checkbox to one option", () => {
    expect(guessMapping(def, [{ name: "plan_pro", kind: "checkbox", options: [] }])).toEqual({ plan_pro: "plan#o2" })
  })
})
