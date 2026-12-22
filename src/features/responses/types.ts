import type { components } from "@/lib/api/schema"

type S = components["schemas"]
export type Submission = S["Submission"]
export type ResponseColumn = S["ResponseColumn"]
export type FileAnswer = S["FileAnswer"]
export type SavedView = S["SavedView"]
export type SubmissionNote = S["SubmissionNote"]
export type ResponseFilters = S["ResponseFilters"]
export type StatusFilter = ResponseFilters["status"]
export type Stage = Submission["stage"]
export type Layout = SavedView["layout"]

/** How the server names responses whose visitors came straight to the form. */
export const DIRECT = "(direct)"
export const sourceLabel = (source: string | null) => (!source || source === DIRECT ? "Direct" : source)

/** Where the team is with a response, in order: the columns of the board. */
export const STAGES: { id: Stage; label: string; dot: string }[] = [
  { id: "new", label: "New", dot: "bg-sky-500" },
  { id: "in_progress", label: "In progress", dot: "bg-amber-500" },
  { id: "waiting", label: "Waiting", dot: "bg-violet-500" },
  { id: "done", label: "Done", dot: "bg-emerald-500" },
  { id: "declined", label: "Declined", dot: "bg-zinc-400" },
]
export const stageOf = (id: Stage) => STAGES.find((s) => s.id === id)!
