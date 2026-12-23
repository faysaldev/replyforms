"use client"

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type RowSelectionState, type VisibilityState } from "@tanstack/react-table"
import { Columns3Icon, InboxIcon, SearchIcon, Share2Icon, SquareKanbanIcon, TableIcon } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { TagChip } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useForm } from "@/features/forms/api"
import { FormPageHeader } from "@/features/forms/components/form-page-header"
import { PdfSettingsDialog } from "@/features/pdf/components/pdf-settings-dialog"
import { useWorkspace } from "@/features/workspaces/context"
import { useMediaQuery } from "@/hooks/use-media-query"
import { useStoredState } from "@/hooks/use-stored-state"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useSubmissionCounts, useSubmissions } from "../api"
import { answerText, columnsFor, formatDuration } from "../format"
import { sourceLabel, type Submission } from "../types"
import { useHiddenResponses } from "../undo"
import { useResponseFilters } from "../use-response-filters"
import { PersonLabel } from "./assignee"
import { BulkBar } from "./bulk-bar"
import { ExportDialog, ExportMenu, type PendingExport } from "./export-menu"
import { ResponseBoard } from "./response-board"
import { ResponseDrawer } from "./response-drawer"
import { ResponseFilters } from "./response-filters"
import { ResponseList } from "./response-list"
import { StageLabel } from "./stage"
import { ViewsBar } from "./views-bar"

const TabCount = ({ n }: { n: number | undefined }) => (n ? <span className="text-xs text-muted-foreground tabular-nums">{` ${n.toLocaleString()}`}</span> : null)

export function ResponsesView() {
  const { formId } = useParams<{ formId: string }>()
  const { workspace, can } = useWorkspace()
  const state = useResponseFilters()
  const { filters, layout, search, setSearch, openId, setParams } = state
  const { status } = filters
  const phone = useMediaQuery("(max-width: 639px)")
  const reviewer = can("REVIEWER")
  const list = useSubmissions(formId, filters)
  const form = useForm(formId)
  const counts = useSubmissionCounts(formId).data
  const hidden = useHiddenResponses()
  const loaded = useMemo(() => list.data?.pages.flatMap((p) => p.submissions) ?? [], [list.data])
  const rows = useMemo(() => loaded.filter((r) => !hidden.has(r.id)), [loaded, hidden])
  const responseColumns = list.data?.pages[0]?.columns
  const total = Math.max(0, (list.data?.pages[0]?.total ?? 0) - (loaded.length - rows.length))

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [visibility, setVisibility] = useStoredState<VisibilityState>(`ff:cols:${formId}`, {})
  const [pending, setPending] = useState<PendingExport | null>(null)
  const [pdfSettings, setPdfSettings] = useState(false)
  useEffect(() => setRowSelection({}), [filters]) // selection never spans different filters

  const columns = useMemo<ColumnDef<Submission>[]>(() => {
    const select: ColumnDef<Submission> = {
      id: "select",
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          aria-label="Select all loaded responses"
          checked={table.getIsAllRowsSelected() ? true : table.getIsSomeRowsSelected() ? "indeterminate" : false}
          onCheckedChange={(v) => table.toggleAllRowsSelected(v === true)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox aria-label="Select response" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(v === true)} onClick={(e) => e.stopPropagation()} />
      ),
    }
    const submitted: ColumnDef<Submission> = {
      id: "submitted",
      header: "Submitted",
      enableHiding: false,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{formatRelative(row.original.createdAt)}</span>,
    }
    const followUp: ColumnDef<Submission>[] = [
      { id: "stage", header: "Stage", cell: ({ row }) => <StageLabel stage={row.original.stage} /> },
      {
        id: "tags",
        header: "Tags",
        cell: ({ row }) =>
          row.original.tags.length ? (
            <span className="flex max-w-56 flex-wrap gap-1">
              {row.original.tags.map((t) => (
                <TagChip key={t} tag={t} />
              ))}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "assignee",
        header: "Assigned to",
        cell: ({ row }) =>
          row.original.assignee ? (
            <span className="flex max-w-40">
              <PersonLabel person={row.original.assignee} />
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
    ]
    const questions: ColumnDef<Submission>[] = (responseColumns ?? []).map((c) => ({
      id: c.fieldId,
      header: c.archived ? `${c.label} (removed)` : c.label,
      cell: ({ row }) => {
        const { answers } = row.original
        // An ending can name the person who got it.
        const own = c.options.some((o) => o.template) ? columnsFor(responseColumns ?? [], answers).find((x) => x.fieldId === c.fieldId)! : c
        const text = answerText(own, answers[c.fieldId])
        return text ? <span className="line-clamp-2 max-w-64 break-words">{text}</span> : <span className="text-muted-foreground">—</span>
      },
    }))
    const source: ColumnDef<Submission> = {
      id: "source",
      header: "Source",
      cell: ({ row }) => {
        const { source: from, utm } = row.original.meta
        return (
          <span className="flex max-w-44 flex-col text-muted-foreground">
            <span className="truncate">{sourceLabel(from)}</span>
            {utm.campaign && <span className="truncate text-xs">{utm.campaign}</span>}
          </span>
        )
      },
    }
    const duration: ColumnDef<Submission> = {
      id: "duration",
      header: "Time",
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDuration(row.original.durationMs)}</span>,
    }
    return [...(reviewer ? [select] : []), submitted, ...followUp, ...questions, source, duration]
  }, [responseColumns, reviewer])

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table manages its own memoisation
  const table = useReactTable({
    data: rows,
    columns,
    state: { rowSelection, columnVisibility: visibility },
    getRowId: (r) => r.id,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
  })
  const selected = rows.filter((r) => rowSelection[r.id])

  const filtered = state.narrowed
  const open = (id: string) => setParams({ response: id })

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <FormPageHeader formId={formId} />
      <ViewsBar formId={formId} state={state} />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs className="max-sm:w-full" value={status} onValueChange={(v) => setParams({ status: v === "complete" ? null : v })}>
            <TabsList className="max-sm:w-full">
              <TabsTrigger value="complete">
                Responses
                <TabCount n={counts?.complete} />
              </TabsTrigger>
              <TabsTrigger value="partial">
                Partial
                <TabCount n={counts?.partial} />
              </TabsTrigger>
              <TabsTrigger value="spam">
                Spam
                <TabCount n={counts?.spam} />
              </TabsTrigger>
              {(counts?.test || status === "test") && (
                <TabsTrigger value="test">
                  Tests
                  <TabCount n={counts?.test} />
                </TabsTrigger>
              )}
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
          <ResponseFilters formId={formId} state={state} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="w-full sm:w-52">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search answers" aria-label="Search answers" />
            {list.isFetching && !list.isFetchingNextPage && (
              <InputGroupAddon align="inline-end">
                <Spinner />
              </InputGroupAddon>
            )}
          </InputGroup>
          <div role="group" aria-label="Layout" className="flex rounded-lg border p-0.5">
            <Button
              variant={layout === "table" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="Table"
              title="Table"
              aria-pressed={layout === "table"}
              onClick={() => setParams({ layout: null })}
            >
              <TableIcon />
            </Button>
            <Button
              variant={layout === "board" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="Board"
              title="Board by stage"
              aria-pressed={layout === "board"}
              onClick={() => setParams({ layout: "board", stage: null })}
            >
              <SquareKanbanIcon />
            </Button>
          </div>
          {layout === "table" && !phone && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" disabled={!responseColumns?.length}>
                  <Columns3Icon data-icon="inline-start" /> Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-80 w-64 overflow-y-auto">
                <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {table
                  .getAllColumns()
                  .filter((c) => c.getCanHide())
                  .map((c) => (
                    <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(v === true)} onSelect={(e) => e.preventDefault()}>
                      <span className="truncate">{String(c.columnDef.header)}</span>
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <ExportMenu formId={formId} filters={filters} disabled={total === 0} onExport={setPending} onPdfSettings={can("EDITOR") ? () => setPdfSettings(true) : undefined} />
        </div>
      </div>

      {layout === "table" && selected.length > 0 && (
        <BulkBar
          formId={formId}
          status={status}
          selected={selected}
          onClear={() => setRowSelection({})}
          onPdf={(ids) => setPending({ request: { filters, format: "pdf", ids } })}
        />
      )}

      {layout === "board" ? (
        <ResponseBoard formId={formId} filters={filters} editable={reviewer} onOpen={open} />
      ) : (
        <>
          {phone && rows.length > 0 ? (
            <ResponseList table={table} columns={responseColumns ?? []} selectable={reviewer} onOpen={open} />
          ) : (
            <Card className="gap-0 overflow-hidden py-0">
              <div className="overflow-x-auto">
                <table className="w-full caption-bottom text-sm">
                  <caption className="sr-only">Responses</caption>
                  <thead className="border-b bg-muted/40">
                    {table.getHeaderGroups().map((g) => (
                      <tr key={g.id}>
                        {g.headers.map((h) => (
                          <th
                            key={h.id}
                            scope="col"
                            className={cn("h-10 px-3 text-left align-middle font-medium whitespace-nowrap text-muted-foreground", h.column.id === "select" && "w-10")}
                          >
                            {h.isPlaceholder ? null : <span className="block max-w-56 truncate">{flexRender(h.column.columnDef.header, h.getContext())}</span>}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {list.isPending ? (
                      Array.from({ length: 6 }, (_, i) => (
                        <tr key={i} className="border-b">
                          <td colSpan={99} className="px-3 py-2.5">
                            <Skeleton className="h-6 w-full" />
                          </td>
                        </tr>
                      ))
                    ) : list.isError ? (
                      <tr>
                        <td colSpan={99} className="px-3 py-10 text-center text-destructive">
                          {errorMessage(list.error)}
                        </td>
                      </tr>
                    ) : rows.length === 0 ? (
                      <tr>
                        <td colSpan={99} className="py-16">
                          <div className="flex flex-col items-center gap-3 text-center">
                            <span className="inline-flex size-11 items-center justify-center rounded-xl border bg-muted/50">
                              <InboxIcon className="size-5 text-muted-foreground" />
                            </span>
                            <p className="font-medium">
                              {filtered
                                ? "No responses match these filters"
                                : status === "spam"
                                  ? "No spam. Nice."
                                  : status === "test"
                                    ? "No test responses. Send one from Share → Send a test response in the builder."
                                  : status === "partial"
                                    ? form.data?.settings.savePartials
                                      ? "No unfinished responses right now. They show up here when someone starts the form and leaves."
                                      : "Unfinished responses aren't saved. Turn on “Save unfinished responses” in Form settings to collect them."
                                    : "No responses yet"}
                            </p>
                            {!filtered && status === "complete" && (
                              <Button variant="outline" asChild>
                                <Link href={workspacePath(workspace.slug, `/forms/${formId}/edit`)}>
                                  <Share2Icon data-icon="inline-start" /> Share your form
                                </Link>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      table.getRowModel().rows.map((row) => (
                        <tr
                          key={row.id}
                          tabIndex={0}
                          aria-selected={row.getIsSelected()}
                          onClick={() => open(row.id)}
                          onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && open(row.id)}
                          className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none aria-selected:bg-primary/5"
                        >
                          {row.getVisibleCells().map((cell) => (
                            <td key={cell.id} className="px-3 py-2.5 align-top">
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{total > 0 && `Showing ${rows.length.toLocaleString()} of ${total.toLocaleString()}`}</span>
            {list.hasNextPage && (
              <Button variant="outline" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
                {list.isFetchingNextPage && <Spinner data-icon="inline-start" />}
                Load more
              </Button>
            )}
          </div>
        </>
      )}

      <ResponseDrawer formId={formId} submissionId={openId} onClose={() => setParams({ response: null })} />
      <ExportDialog formId={formId} pending={pending} onClose={() => setPending(null)} />
      <PdfSettingsDialog formId={formId} open={pdfSettings} onOpenChange={setPdfSettings} />
    </div>
  )
}
