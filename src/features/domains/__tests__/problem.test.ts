import { describe, expect, it } from "vitest"
import { problemWith } from "../components/domain-list"

const cname = { type: "CNAME" as const, name: "forms.acme.com", value: "app.example.com", found: false, seen: [] }

describe("what is wrong with a DNS record", () => {
  it("says which name to use when the provider doubled the domain", () => {
    const text = problemWith({ ...cname, problem: "wrong_name", seen: ["forms.acme.com.acme.com"] }, "acme.com")
    expect(text).toContain("forms.acme.com.acme.com")
    expect(text).toContain("“forms”")
  })
  it("explains a proxy or an old A record apart from a wrong target", () => {
    expect(problemWith({ ...cname, problem: "wrong_value", seen: ["104.21.3.4", "2606:4700::1"] }, "acme.com")).toContain("DNS only")
    expect(problemWith({ ...cname, problem: "wrong_value", seen: ["old.example.net"] }, "acme.com")).toContain("old.example.net")
  })
  it("has nothing to say about a record that is fine", () => {
    expect(problemWith({ ...cname, found: true, problem: null }, "acme.com")).toBeNull()
  })
})
