import { describe, expect, it } from "vitest"
import type { AuditEntry } from "./api"
import { auditDetail, auditSentence } from "./describe"

const entry = (action: AuditEntry["action"], name: string, data: AuditEntry["data"] = {}): AuditEntry => ({ id: "1", action, actor: null, target: { type: "x", id: null, name }, data, createdAt: "2026-01-01T00:00:00Z" })

describe("audit log wording", () => {
  it("puts the name into the sentence", () => {
    expect(auditSentence(entry("form.moved", "Contact"))).toEqual({ before: "moved ", name: "Contact", after: " to another folder" })
    expect(auditSentence(entry("member.left", "Sam"))).toEqual({ before: "left the workspace", name: null, after: "" })
  })
  it("says what changed", () => {
    expect(auditDetail(entry("member.role_changed", "Sam", { from: "VIEWER", to: "EDITOR" }))).toBe("viewer → editor")
    expect(auditDetail(entry("form.settings_changed", "F", { changed: ["thankYouTitle", "offline"] }))).toBe("changed: thank you title, offline")
    expect(auditDetail(entry("payment.paid", "F", { amount: 25, currency: "EUR" }))).toBe("€25.00")
    expect(auditDetail(entry("form.published", "F"))).toBeNull()
  })
})
