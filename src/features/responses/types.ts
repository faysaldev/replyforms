import type { components } from "@/lib/api/schema"

type S = components["schemas"]
export type Submission = S["Submission"]
export type ResponseColumn = S["ResponseColumn"]
export type FileAnswer = S["FileAnswer"]
export type StatusFilter = "complete" | "partial" | "spam" | "all"

export interface ResponseFilters {
  status: StatusFilter
  from?: string
  to?: string
  q?: string
}
