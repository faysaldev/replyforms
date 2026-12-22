import { describe, expect, it } from "vitest"
import { cssProblem, scopedCss } from "../custom-css"

describe("custom CSS", () => {
  it("allows restyling", () => {
    const css = '.rf-title { color: red; content: "}" }\n@media (min-width: 600px) { .rf-card { padding: 2rem } }'
    expect(cssProblem(css)).toBeNull()
    expect(scopedCss(css)).toContain("@scope (.rf-form)")
  })
  it.each([
    ["</style><script>alert(1)</script>"],
    ["@import 'x.css';"],
    [".a { background: url(x.png) }"],
    [".a { background: u\\72l(x.png) }"],
    [".a { background: ur/**/l(//evil.test) }"],
    ["} body { display: none"],
    [".a { color: red"],
    [".a { content: 'x\n' }"],
    ["/* open"],
  ])("refuses %s", (css) => {
    expect(cssProblem(css)).not.toBeNull()
    expect(scopedCss(css)).toBe("")
  })
})
