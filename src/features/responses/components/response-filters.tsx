"use client"

import { XIcon } from "lucide-react"
import { FilterSelect } from "@/components/app/filter-select"
import { Button } from "@/components/ui/button"
import { useWorkspace } from "@/features/workspaces/context"
import { useResponseSources, useResponseTags } from "../review"
import { DIRECT, sourceLabel, STAGES } from "../types"
import { DATE_PRESETS, type ResponseFilterState } from "../use-response-filters"
import { personName, usePeople } from "./assignee"

export function ResponseFilters({ formId, state }: { formId: string; state: ResponseFilterState }) {
  const { user } = useWorkspace()
  const people = usePeople()
  const tags = useResponseTags(formId).data ?? []
  const sources = useResponseSources(formId).data ?? []
  const { filters, preset, layout, setParams } = state
  // A tag from a link or saved view stays selectable after its last response lost it.
  const tagOptions = [
    ...tags.map(({ tag, count }) => ({ id: tag, label: `${tag} (${count.toLocaleString("en")})` })),
    ...(filters.tag && !tags.some((t) => t.tag === filters.tag) ? [{ id: filters.tag, label: filters.tag }] : []),
  ]
  const sourceOptions = [
    ...sources.map(({ source, count }) => ({ id: source, label: `${sourceLabel(source)} (${count.toLocaleString("en")})` })),
    { id: DIRECT, label: sourceLabel(DIRECT) },
    ...(filters.source && filters.source !== DIRECT && !sources.some((s) => s.source === filters.source) ? [{ id: filters.source, label: sourceLabel(filters.source) }] : []),
  ]

  return (
    <>
      <FilterSelect
        label="Date range"
        any={DATE_PRESETS.all}
        value={preset === "all" ? undefined : preset}
        options={Object.entries(DATE_PRESETS).flatMap(([id, label]) => (id === "all" ? [] : [{ id, label }]))}
        onChange={(range) => setParams({ range })}
      />
      {/* The board already shows every stage side by side. */}
      {layout === "table" && <FilterSelect label="Stage" any="Any stage" value={filters.stage} options={STAGES} onChange={(stage) => setParams({ stage })} />}
      {tagOptions.length > 0 && <FilterSelect label="Tag" any="Any tag" value={filters.tag} options={tagOptions} onChange={(tag) => setParams({ tag })} />}
      <FilterSelect
        label="Assigned to"
        any="Anyone"
        value={filters.assignee}
        options={[
          { id: "me", label: "Assigned to me" },
          { id: "none", label: "Not assigned" },
          ...people.filter((p) => p.id !== user.id).map((p) => ({ id: p.id, label: personName(p) })),
        ]}
        onChange={(assignee) => setParams({ assignee })}
      />
      {(sources.length > 0 || filters.source) && (
        <FilterSelect label="Came from" any="Any source" value={filters.source} options={sourceOptions} onChange={(source) => setParams({ source })} />
      )}
      {state.narrowed && (
        <Button variant="ghost" size="sm" onClick={state.clear}>
          <XIcon data-icon="inline-start" /> Clear filters
        </Button>
      )}
    </>
  )
}
