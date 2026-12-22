import { QueryClient, type InfiniteData } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"
import { queryKeys } from "@/lib/query-keys"
import { patchResponses } from "./review"
import type { ResponseFilters, Stage, Submission } from "./types"

const FORM = "form1"
const response = (id: string, stage: Stage) => ({ id, stage, tags: [] as string[] }) as unknown as Submission
type List = InfiniteData<{ submissions: Submission[]; total: number }>

function setup(lists: [ResponseFilters, Submission[]][]) {
  const qc = new QueryClient()
  for (const [filters, submissions] of lists)
    qc.setQueryData<List>(queryKeys.submissionList(FORM, filters), { pages: [{ submissions, total: submissions.length }], pageParams: [null] })
  const read = (filters: ResponseFilters) => {
    const page = qc.getQueryData<List>(queryKeys.submissionList(FORM, filters))!.pages[0]!
    return { ids: page.submissions.map((s) => s.id), total: page.total }
  }
  return { qc, read }
}
const move = (stage: Stage) => (s: Submission) => ({ ...s, stage })

describe("showing a review change before the server answers", () => {
  it("moves a card to the other column of the board and updates both totals", () => {
    const fresh = { status: "complete", stage: "new" } as const
    const done = { status: "complete", stage: "done" } as const
    const { qc, read } = setup([
      [fresh, [response("a", "new"), response("b", "new")]],
      [done, [response("c", "done")]],
    ])
    patchResponses(qc, FORM, new Set(["a"]), move("done"))
    expect(read(fresh)).toEqual({ ids: ["b"], total: 1 })
    expect(read(done)).toEqual({ ids: ["a", "c"], total: 2 })
  })

  it("keeps the row in lists of every stage", () => {
    const all = { status: "complete" } as const
    const { qc, read } = setup([[all, [response("a", "new")]]])
    patchResponses(qc, FORM, new Set(["a"]), move("done"))
    expect(read(all)).toEqual({ ids: ["a"], total: 1 })
  })

  it("doesn't put it on a board with other filters, where it may not belong", () => {
    const mine = { status: "complete", stage: "done", assignee: "me" } as const
    const { qc, read } = setup([
      [{ status: "complete", stage: "new" }, [response("a", "new")]],
      [mine, []],
    ])
    patchResponses(qc, FORM, new Set(["a"]), move("done"))
    expect(read(mine)).toEqual({ ids: [], total: 0 })
  })
})
