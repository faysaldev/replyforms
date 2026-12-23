"use client"

import { ContactIcon, KanbanIcon, ListIcon, SearchIcon, XIcon } from "lucide-react"
import { useMemo } from "react"
import { EmptyState } from "@/components/app/empty-state"
import { FilterSelect } from "@/components/app/filter-select"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { personName, usePeople } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { useUrlParams, useUrlSearch } from "@/hooks/use-url-params"
import { useLeads, useLeadTags } from "../api"
import { LEAD_STAGES, type LeadFilters } from "../types"
import { LeadActions } from "./lead-actions"
import { LeadBoard } from "./lead-board"
import { LeadDrawer } from "./lead-drawer"
import { LeadTable } from "./lead-table"

const NONE: LeadFilters = {}

export function LeadsView() {
  const { user, can } = useWorkspace()
  const people = usePeople()
  const tags = useLeadTags().data ?? []
  const url = useUrlParams()
  const { params, setParams } = url
  const { search, setSearch, q } = useUrlSearch(url)
  const board = params.get("layout") === "board"
  const stage = LEAD_STAGES.find((s) => s.id === params.get("stage"))?.id
  const tag = params.get("tag") ?? undefined
  const owner = params.get("owner") ?? undefined
  const narrowed = Boolean(q || tag || owner || (stage && !board))
  const filters = useMemo<LeadFilters>(() => ({ q: q || undefined, tag, owner, ...(board ? {} : { stage }) }), [q, tag, owner, stage, board])
  const total = useLeads(narrowed ? filters : NONE).data?.pages[0]?.total
  const open = (contact: string | null) => setParams({ contact })

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader title="Contacts" description="Everyone who answered your forms, and how far you are with them." actions={<LeadActions filters={filters} onCreated={open} />} />

      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={board ? "board" : "table"} onValueChange={(v) => setParams({ layout: v === "board" ? "board" : null })}>
          <TabsList aria-label="Layout">
            <TabsTrigger value="table">
              <ListIcon /> List
            </TabsTrigger>
            <TabsTrigger value="board">
              <KanbanIcon /> Pipeline
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <InputGroup className="h-8 w-full sm:w-60">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search contacts" aria-label="Search contacts" />
        </InputGroup>
        {!board && <FilterSelect label="Stage" any="Any stage" value={stage} options={LEAD_STAGES} onChange={(v) => setParams({ stage: v })} />}
        {(tags.length > 0 || tag) && (
          <FilterSelect
            label="Tag"
            any="Any tag"
            value={tag}
            options={[...new Set([...tags, ...(tag ? [tag] : [])])].map((t) => ({ id: t, label: t }))}
            onChange={(v) => setParams({ tag: v })}
          />
        )}
        <FilterSelect
          label="Owner"
          any="Any owner"
          value={owner}
          options={[{ id: "me", label: "Mine" }, { id: "none", label: "No owner" }, ...people.filter((p) => p.id !== user.id).map((p) => ({ id: p.id, label: personName(p) }))]}
          onChange={(v) => setParams({ owner: v })}
        />
        {narrowed && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("")
              setParams({ q: null, stage: null, tag: null, owner: null })
            }}
          >
            <XIcon data-icon="inline-start" /> Clear filters
          </Button>
        )}
        {total !== undefined && (
          <span className="ml-auto text-sm text-muted-foreground tabular-nums" role="status">
            {total.toLocaleString("en")} {total === 1 ? "contact" : "contacts"}
          </span>
        )}
      </div>

      {total === 0 ? (
        <EmptyState icon={ContactIcon} title={narrowed ? "No contacts match" : "No contacts yet"}>
          {narrowed ? "Try fewer filters." : "In the form builder, open an email question and set “Save to contact as: Email”. Every response then adds or updates a contact."}
        </EmptyState>
      ) : board ? (
        <LeadBoard filters={filters} editable={can("REVIEWER")} onOpen={open} onShowStage={(s) => setParams({ layout: null, stage: s })} />
      ) : (
        <LeadTable filters={filters} onOpen={open} />
      )}
      <LeadDrawer leadId={params.get("contact")} onClose={() => open(null)} />
    </div>
  )
}
