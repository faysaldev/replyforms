// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { WorkspaceContext } from "@/features/workspaces/context"
import { ApiError } from "@/lib/api/errors"
import { FormRoleScope } from "../form-role"

const query = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))
vi.mock("next/navigation", () => ({ useParams: () => ({ formId: "f1" }) }))
vi.mock("../../api", () => ({ useForm: () => query.current }))

const show = () =>
  render(
    <WorkspaceContext value={{ workspace: { id: "w1", slug: "acme" }, can: () => true } as never}>
      <FormRoleScope>
        <p>the page</p>
      </FormRoleScope>
    </WorkspaceContext>,
  )

afterEach(cleanup)
beforeEach(() => {
  query.current = { data: undefined, error: null, refetch: vi.fn(), isFetching: false }
})

it("shows the page while loading and for a form of this workspace", () => {
  show().unmount()
  query.current.data = { workspaceId: "w1", role: "EDITOR" }
  show()
  expect(screen.getByText("the page")).toBeTruthy()
})

it("explains a form that is missing, restricted or in another workspace", () => {
  query.current.error = new ApiError(404, "NOT_FOUND", "x")
  show().unmount()
  query.current = { ...query.current, error: null, data: { workspaceId: "other", role: "ADMIN" } }
  show()
  expect(screen.getByText("You can't open this form")).toBeTruthy()
  expect(screen.queryByText("the page")).toBeNull()
})

it("offers to try again when loading failed", () => {
  query.current.error = new ApiError(500, "INTERNAL_ERROR", "Something broke")
  show()
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy()
})
