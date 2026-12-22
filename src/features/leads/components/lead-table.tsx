"use client"

import { TagIcon, Trash2Icon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { TagChip, TagInput } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AssigneeSelect, PersonLabel } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { useBulkLeads, useLeads, useLeadTags, type BulkLeads } from "../api"
import { leadName, type LeadFilters } from "../types"
import { LeadStageLabel, LeadStageSelect } from "./lead-stage"

function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { can } = useWorkspace()
  const bulk = useBulkLeads()
  const known = useLeadTags().data ?? []
  const [confirming, setConfirming] = useState(false)
  const count = `${ids.length} ${ids.length === 1 ? "contact" : "contacts"}`
  const run = (change: Omit<BulkLeads, "ids">, done: string) =>
    bulk.mutate(
      { ids, ...change },
      {
        onSuccess: () => {
          toast.success(done)
          setConfirming(false)
          onDone()
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )
  return (
    <div role="region" aria-label="Selected contacts" className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
      <span className="font-medium">{count}</span>
      <span className="w-40">
        <LeadStageSelect value={undefined} keep="Move to…" disabled={bulk.isPending} onChange={(stage) => stage && run({ stage }, `${count} moved`)} />
      </span>
      <span className="w-44">
        <AssigneeSelect value={undefined} label="Give to" placeholder="Give to…" disabled={bulk.isPending} onChange={(p) => run({ ownerId: p?.id ?? null }, `${count} updated`)} />
      </span>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <TagIcon data-icon="inline-start" /> Add tag
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64">
          <TagInput label="Tags to add" value={[]} suggestions={known} onChange={(addTags) => run({ addTags }, `${count} tagged`)} />
        </PopoverContent>
      </Popover>
      {can("EDITOR") && (
        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
          <Trash2Icon data-icon="inline-start" /> Delete
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Clear selection" onClick={onDone}>
        <XIcon />
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${count}?`}
        description="Removes them with their notes and history. Their responses and tasks stay."
        action="Delete"
        pending={bulk.isPending}
        onConfirm={() => run({ delete: true }, `${count} deleted`)}
      />
    </div>
  )
}

export function LeadTable({ filters, onOpen }: { filters: LeadFilters; onOpen: (id: string) => void }) {
  const { can } = useWorkspace()
  const list = useLeads(filters)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const rows = list.data?.pages.flatMap((p) => p.leads) ?? []
  // Contacts that a filter has hidden since aren't changed by accident.
  const chosen = rows.filter((l) => selected.has(l.id)).map((l) => l.id)
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  if (list.isError) return <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
  if (list.isPending) return <Skeleton className="h-64 rounded-xl" />
  return (
    <>
      {chosen.length > 0 && <BulkBar ids={chosen} onDone={() => setSelected(new Set())} />}
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              {can("REVIEWER") && (
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    aria-label="Select all shown"
                    checked={chosen.length === 0 ? false : chosen.length === rows.length ? true : "indeterminate"}
                    onCheckedChange={(on) => setSelected(new Set(on === true ? rows.map((l) => l.id) : []))}
                  />
                </TableHead>
              )}
              <TableHead className={can("REVIEWER") ? undefined : "pl-4"}>Contact</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="hidden lg:table-cell">Tags</TableHead>
              <TableHead className="hidden md:table-cell">Owner</TableHead>
              <TableHead className="hidden text-right md:table-cell">Responses</TableHead>
              <TableHead className="hidden pr-4 sm:table-cell">Last active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((l) => (
              <TableRow key={l.id} data-state={selected.has(l.id) ? "selected" : undefined}>
                {can("REVIEWER") && (
                  <TableCell className="pl-4">
                    <Checkbox aria-label={`Select ${leadName(l)}`} checked={selected.has(l.id)} onCheckedChange={(on) => toggle(l.id, on === true)} />
                  </TableCell>
                )}
                <TableCell className={can("REVIEWER") ? "max-w-0 sm:max-w-60" : "max-w-0 pl-4 sm:max-w-60"}>
                  <button type="button" className="block max-w-full truncate font-medium max-md:py-2 underline-offset-4 hover:underline" onClick={() => onOpen(l.id)}>
                    {leadName(l)}
                  </button>
                  <span className="block truncate text-xs text-muted-foreground">{[l.company, l.name ? l.email : null].filter(Boolean).join(" · ")}</span>
                </TableCell>
                <TableCell>
                  <LeadStageLabel stage={l.stage} />
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <span className="flex flex-wrap gap-1">
                    {l.tags.map((t) => (
                      <TagChip key={t} tag={t} />
                    ))}
                  </span>
                </TableCell>
                <TableCell className="hidden max-w-40 md:table-cell">{l.owner ? <PersonLabel person={l.owner} /> : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="hidden text-right tabular-nums md:table-cell">{l.responseCount}</TableCell>
                <TableCell className="hidden pr-4 text-muted-foreground sm:table-cell">{formatRelative(l.lastActiveAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {list.hasNextPage && (
        <Button variant="outline" className="self-center" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {list.isFetchingNextPage && <Spinner data-icon="inline-start" />} Load more
        </Button>
      )}
    </>
  )
}
