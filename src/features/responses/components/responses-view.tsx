"use client"

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type RowSelectionState, type VisibilityState } from "@tanstack/react-table"
import { BanIcon, CheckIcon, Columns3Icon, InboxIcon, SearchIcon, Share2Icon, Trash2Icon, XIcon } from "lucide-react"
import Link from "next/link"
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FormPageHeader } from "@/features/forms/components/form-page-header"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useSubmissionCounts, useSubmissions } from "../api"
import { answerText, formatDuration } from "../format"
import type { ResponseFilters, StatusFilter, Submission } from "../types"
import { useHiddenResponses, useResponseActions } from "../undo"
import { ExportButton } from "./export-menu"
import { ResponseDrawer } from "./response-drawer"

const DATE_PRESETS = { all: "All time", today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days" } as const
type DatePreset = keyof typeof DATE_PRESETS

const utcDay = (offsetDays = 0) => new Date(Date.now() - offsetDays * 86_400_000).toISOString().slice(0, 10)
const presetRange = (p: DatePreset): { from?: string; to?: string } =>
  p === "all" ? {} : p === "today" ? { from: utcDay() } : { from: utcDay(Number(p.replace("d", "")) - 1) }

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Column visibility per form, remembered in this browser. */
function useColumnVisibility(formId: string) {
  const key = `ff:cols:${formId}`
  const [state, setState] = useState<VisibilityState>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}") as VisibilityState
    } catch {
      return {}
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      /* private mode */
    }
  }, [key, state])
  return [state, setState] as const
}

const TabCount = ({ n }: { n: number | undefined }) => (n ? <span className="text-xs text-muted-foreground tabular-nums">{n.toLocaleString()}</span> : null)

export function ResponsesView() {
  const { formId } = useParams<{ formId: string }>()
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const status = (["complete", "partial", "spam", "all"].includes(params.get("status") ?? "") ? params.get("status") : "complete") as StatusFilter
  const preset = ((params.get("range") ?? "all") in DATE_PRESETS ? params.get("range") ?? "all" : "all") as DatePreset
  const [search, setSearch] = useState(params.get("q") ?? "")
  const q = useDebounced(search.trim(), 300)
  const openId = params.get("response")

  const setParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(updates)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }
  useEffect(() => {
    if ((params.get("q") ?? "") !== q) setParam({ q: q || null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced search
  }, [q])

  const filters: ResponseFilters = useMemo(() => ({ status, q, ...presetRange(preset) }), [status, q, preset])
  const list = useSubmissions(formId, filters)
  const counts = useSubmissionCounts(formId).data
  const actions = useResponseActions(formId)
  const hidden = useHiddenResponses()
  const loaded = useMemo(() => list.data?.pages.flatMap((p) => p.submissions) ?? [], [list.data])
  const rows = useMemo(() => loaded.filter((r) => !hidden.has(r.id)), [loaded, hidden])
  const responseColumns = list.data?.pages[0]?.columns
  const total = Math.max(0, (list.data?.pages[0]?.total ?? 0) - (loaded.length - rows.length))

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [visibility, setVisibility] = useColumnVisibility(formId)
  const [confirmDelete, setConfirmDelete] = useState(false)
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
      cell: ({ row }) => <Checkbox aria-label="Select response" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(v === true)} onClick={(e) => e.stopPropagation()} />,
    }
    const submitted: ColumnDef<Submission> = {
      id: "submitted",
      header: "Submitted",
      enableHiding: false,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{formatRelative(row.original.createdAt)}</span>,
    }
    const questions: ColumnDef<Submission>[] = (responseColumns ?? []).map((c) => ({
      id: c.fieldId,
      header: c.archived ? `${c.label} (removed)` : c.label,
      cell: ({ row }) => {
        const text = answerText(c, row.original.answers[c.fieldId])
        return text ? <span className="line-clamp-2 max-w-64 break-words">{text}</span> : <span className="text-muted-foreground">—</span>
      },
    }))
    const duration: ColumnDef<Submission> = {
      id: "duration",
      header: "Time",
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDuration(row.original.durationMs)}</span>,
    }
    return [...(can("EDITOR") ? [select] : []), submitted, ...questions, duration]
  }, [responseColumns, can])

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

  /** Runs an action on the selected rows; each one shows its own Undo. */
  const run = (action: (rows: Submission[]) => void) => {
    action(selected)
    setRowSelection({})
    setConfirmDelete(false)
  }

  const filtered = Boolean(q) || preset !== "all"

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <FormPageHeader formId={formId} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={status} onValueChange={(v) => setParam({ status: v === "complete" ? null : v })}>
            <TabsList>
              <TabsTrigger value="complete">Responses<TabCount n={counts?.complete} /></TabsTrigger>
              <TabsTrigger value="partial">Partial<TabCount n={counts?.partial} /></TabsTrigger>
              <TabsTrigger value="spam">Spam<TabCount n={counts?.spam} /></TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
          <Select value={preset} onValueChange={(v) => setParam({ range: v === "all" ? null : v })}>
            <SelectTrigger size="sm" className="w-36" aria-label="Date range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(DATE_PRESETS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="w-full sm:w-64">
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
          <ExportButton formId={formId} filters={filters} disabled={total === 0} />
        </div>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm" role="region" aria-label="Bulk actions">
          <span className="font-medium">{selected.length} selected</span>
          {(status === "complete" || status === "all") && (
            <Button variant="outline" size="sm" onClick={() => run(actions.markSpam)}>
              <BanIcon data-icon="inline-start" /> Mark as spam
            </Button>
          )}
          {(status === "spam" || status === "all") && (
            <Button variant="outline" size="sm" onClick={() => run(actions.restore)}>
              <CheckIcon data-icon="inline-start" /> Not spam
            </Button>
          )}
          <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => (selected.length > 1 ? setConfirmDelete(true) : run(actions.remove))}>
            <Trash2Icon data-icon="inline-start" /> Delete
          </Button>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setRowSelection({})}>
            <XIcon data-icon="inline-start" /> Clear
          </Button>
        </div>
      )}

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
                      <p className="font-medium">{filtered ? "No responses match these filters" : status === "spam" ? "No spam. Nice." : status === "partial" ? "No unfinished responses. Turn on “Save unfinished responses” in Form settings to collect them." : "No responses yet"}</p>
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
                    onClick={() => setParam({ response: row.id })}
                    onKeyDown={(e) => e.key === "Enter" && setParam({ response: row.id })}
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

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total > 0 && `Showing ${rows.length.toLocaleString()} of ${total.toLocaleString()}`}</span>
        {list.hasNextPage && (
          <Button variant="outline" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {list.isFetchingNextPage && <Spinner data-icon="inline-start" />}
            Load more
          </Button>
        )}
      </div>

      <ResponseDrawer formId={formId} submissionId={openId} onClose={() => setParam({ response: null })} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selected.length} responses?</AlertDialogTitle>
            <AlertDialogDescription>You can undo for a few seconds. After that, the answers and uploaded files are gone for good.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={() => run(actions.remove)}>
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
