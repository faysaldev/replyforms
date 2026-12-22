// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"
import type { Approval } from "../api"
import { ApprovalCard, ApprovalDetails } from "../components/approval-card"

vi.mock("@/features/workspaces/context", () => ({ useWorkspace: () => ({ can: () => true }) }))
vi.mock("../api", () => ({ useApprovalActions: () => ({ decide: {}, cancel: {}, remind: {} }) }))
afterEach(cleanup)

const approval: Approval = {
  id: "a1",
  status: "pending",
  form: { id: "f1", title: "Quote" },
  submissionId: "s1",
  canOpen: false,
  respondent: "Alice",
  answers: Array.from({ length: 8 }, (_, i) => ({ label: `Question ${i + 1}`, value: `Answer ${i + 1}` })),
  total: "$250.00",
  steps: [{ name: "Manager", rule: "any" }],
  step: 0,
  requests: [],
  waitingForMe: true,
  startedBy: null,
  createdAt: "2026-12-23T00:00:00Z",
  finishedAt: null,
}

it("shows what is decided on: a few answers and the total, the rest on request", async () => {
  render(<ApprovalDetails approval={approval} answers />)
  expect(screen.getByText("$250.00")).toBeTruthy()
  expect(screen.getByText("Answer 6")).toBeTruthy()
  expect(screen.queryByText("Answer 7")).toBeNull()
  await userEvent.click(screen.getByRole("button", { name: "Show all 8 answers" }))
  expect(screen.getByText("Answer 8")).toBeTruthy()
  // Reminding and stopping need the form.
  expect(screen.queryByRole("button", { name: "Remind" })).toBeNull()
  cleanup()
  render(<ApprovalCard approval={{ ...approval, canOpen: true }} />)
  expect(screen.getByRole("button", { name: "Remind" })).toBeTruthy()
  expect(screen.queryByText("Answer 1")).toBeNull() // next to the response itself
})
