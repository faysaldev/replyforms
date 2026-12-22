import { expect, it } from "vitest"
import type { Notification } from "../api"
import { describeNotification } from "../describe"

const news = (type: Notification["type"], count: number): Notification => ({
  id: "n1",
  type,
  count,
  data: { formId: "f1", formTitle: "Contact", submissionId: "s1" },
  workspace: { id: "w1", name: "Acme", slug: "acme" },
  read: false,
  createdAt: "2026-12-23T00:00:00Z",
})

it("says how often something happened, once", () => {
  expect(describeNotification(news("response", 3))).toMatchObject({ title: "3 new responses to “Contact”", repeats: false })
  expect(describeNotification(news("note", 3)).repeats).toBe(true)
  expect(describeNotification(news("note", 1)).repeats).toBe(false)
})
it("sends an approver to their approvals: they may not be able to open the form", () => {
  expect(describeNotification(news("approval", 1)).href).toBe("/w/acme/approvals")
})
