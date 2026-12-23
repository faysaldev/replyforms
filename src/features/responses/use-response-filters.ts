"use client"

import { useMemo } from "react"
import { useUrlParams, useUrlSearch } from "@/hooks/use-url-params"
import { STAGES, type Layout, type ResponseFilters, type Stage, type StatusFilter } from "./types"

export const DATE_PRESETS = { all: "All time", today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days" } as const
export type DatePreset = keyof typeof DATE_PRESETS

const STATUSES: readonly string[] = ["complete", "partial", "spam", "test", "all"]
const utcDay = (offsetDays = 0) => new Date(Date.now() - offsetDays * 86_400_000).toISOString().slice(0, 10)
const presetRange = (p: DatePreset): { from?: string } => (p === "all" ? {} : { from: utcDay(p === "today" ? 0 : Number(p.replace("d", "")) - 1) })

/** What the responses page shows. It all lives in the address, so any view can be shared as a link. */
export function useResponseFilters() {
  const url = useUrlParams()
  const { params, setParams } = url
  const { search, setSearch, q } = useUrlSearch(url)

  const status = (STATUSES.includes(params.get("status") ?? "") ? params.get("status") : "complete") as StatusFilter
  const preset = ((params.get("range") ?? "all") in DATE_PRESETS ? (params.get("range") ?? "all") : "all") as DatePreset
  const stage = STAGES.find((s) => s.id === params.get("stage"))?.id
  const tag = params.get("tag") || undefined
  const assignee = params.get("assignee") || undefined
  const source = params.get("source") || undefined
  const layout: Layout = params.get("layout") === "board" ? "board" : "table"

  const filters = useMemo<ResponseFilters>(() => ({ status, q: q || undefined, ...presetRange(preset), stage, tag, assignee, source }), [status, q, preset, stage, tag, assignee, source])

  return {
    filters,
    layout,
    preset,
    search,
    setSearch,
    openId: params.get("response"),
    /** Anything beyond the Responses / Partial / Spam / Test / All tabs. */
    narrowed: Boolean(q || stage || tag || assignee || source) || preset !== "all",
    setParams,
    setStage: (next: Stage | undefined) => setParams({ stage: next }),
    clear: () => {
      setSearch("")
      setParams({ q: null, range: null, stage: null, tag: null, assignee: null, source: null })
    },
    /** Shows a saved view (null = the plain list). */
    show: (view: { filters: ResponseFilters; layout: Layout } | null) => {
      const f = view?.filters
      setSearch(f?.q ?? "")
      setParams({
        status: f && f.status !== "complete" ? f.status : null,
        q: f?.q,
        stage: f?.stage,
        tag: f?.tag,
        assignee: f?.assignee,
        source: f?.source,
        layout: view?.layout === "board" ? "board" : null,
        range: null,
      })
    },
  }
}
export type ResponseFilterState = ReturnType<typeof useResponseFilters>

/** Same view, whatever order or empty values the filters have. Dates aren't part of a view. */
export function sameView(a: { filters: ResponseFilters; layout: Layout }, b: { filters: ResponseFilters; layout: Layout }) {
  const key = ({ filters: f, layout }: typeof a) => JSON.stringify([layout, f.status, f.q ?? "", f.stage ?? "", f.tag ?? "", f.assignee ?? "", f.source ?? ""])
  return key(a) === key(b)
}
