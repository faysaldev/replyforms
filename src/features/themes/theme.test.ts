import { describe, expect, it } from "vitest"
import { DEFAULT_THEME, themeVars, usesDefaultColors } from "./theme"

describe("ReplyForms themes", () => {
  it("adapts the default form to the app theme and keeps the orange submit button legible", () => {
    expect(usesDefaultColors(null)).toBe(true)
    expect(themeVars(DEFAULT_THEME)).toMatchObject({ "--card": "var(--rf-form-card)", "--cta": "#FF5B25", "--cta-text": "#0a0a0a" })
  })
  it("respects colors selected by the form owner", () => {
    expect(usesDefaultColors({ primaryColor: "#112233" })).toBe(false)
    expect(themeVars({ cardColor: "#112233", primaryColor: "#fefefe" })).toMatchObject({
      "--card": "#112233",
      "--foreground": "#fafafa",
      "--cta": "#fefefe",
    })
  })
})
