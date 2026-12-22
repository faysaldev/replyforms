"use client"

import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useWorkspace } from "@/features/workspaces/context"
import { useResponseTags } from "../review"
import { STAGES } from "../types"
import { DATE_PRESETS, type ResponseFilterState } from "../use-response-filters"
import { personName, usePeople } from "./assignee"

const ANY = "any"

function Filter({
  label,
  value,
  any,
  options,
  onChange,
}: {
  label: string
  value: string | undefined
  any: string
  options: { id: string; label: string }[]
  onChange: (value: string | null) => void
}) {
  return (
    <Select value={value ?? ANY} onValueChange={(v) => onChange(v === ANY ? null : v)}>
      <SelectTrigger size="sm" className="max-w-44" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            <span className="truncate">{o.label}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function ResponseFilters({ formId, state }: { formId: string; state: ResponseFilterState }) {
  const { user } = useWorkspace()
  const people = usePeople()
  const tags = useResponseTags(formId).data ?? []
  const { filters, preset, layout, setParams } = state
  // A tag from a link or saved view stays selectable after its last response lost it.
  const tagOptions = [
    ...tags.map(({ tag, count }) => ({ id: tag, label: `${tag} (${count.toLocaleString("en")})` })),
    ...(filters.tag && !tags.some((t) => t.tag === filters.tag) ? [{ id: filters.tag, label: filters.tag }] : []),
  ]

  return (
    <>
      <Filter
        label="Date range"
        any={DATE_PRESETS.all}
        value={preset === "all" ? undefined : preset}
        options={Object.entries(DATE_PRESETS).flatMap(([id, label]) => (id === "all" ? [] : [{ id, label }]))}
        onChange={(range) => setParams({ range })}
      />
      {/* The board already shows every stage side by side. */}
      {layout === "table" && <Filter label="Stage" any="Any stage" value={filters.stage} options={STAGES} onChange={(stage) => setParams({ stage })} />}
      {tagOptions.length > 0 && <Filter label="Tag" any="Any tag" value={filters.tag} options={tagOptions} onChange={(tag) => setParams({ tag })} />}
      <Filter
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
      {state.narrowed && (
        <Button variant="ghost" size="sm" onClick={state.clear}>
          <XIcon data-icon="inline-start" /> Clear filters
        </Button>
      )}
    </>
  )
}
