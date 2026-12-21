"use client"

import { FileTextIcon, SearchIcon } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useForms, type ListStatus } from "../api"
import { CreateFormDialog } from "./create-form-dialog"
import { FormActionsMenu } from "./form-actions-menu"
import { StatusBadge } from "./status-badge"

const TABS: { value: ListStatus; label: string }[] = [
  { value: "active", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Published" },
  { value: "closed", label: "Closed" },
  { value: "archived", label: "Archived" },
]

function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

export function FormsView() {
  const { workspace, can } = useWorkspace()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const status = (TABS.find((t) => t.value === params.get("status"))?.value ?? "active") as ListStatus
  const [search, setSearch] = useState(params.get("q") ?? "")
  const q = useDebounced(search.trim(), 300)
  const [creating, setCreating] = useState(params.get("new") === "1")

  // Filters live in the URL so the view is shareable and survives reloads.
  useEffect(() => {
    const next = new URLSearchParams()
    if (status !== "active") next.set("status", status)
    if (q) next.set("q", q)
    const query = next.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [status, q, pathname, router])

  const forms = useForms(workspace.id, { status, q })
  const rows = forms.data?.pages.flatMap((p) => p.forms) ?? []
  const setStatus = (value: string) => {
    const next = new URLSearchParams(params)
    if (value === "active") next.delete("status")
    else next.set("status", value)
    router.replace(`${pathname}?${next}`, { scroll: false })
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader
        title="Forms"
        description="Build forms, share them, and collect responses."
        actions={can("EDITOR") && <CreateFormDialog open={creating} onOpenChange={setCreating} />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={status} onValueChange={setStatus}>
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <InputGroup className="sm:w-72">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search forms" aria-label="Search forms" />
          {forms.isFetching && !forms.isFetchingNextPage && (
            <InputGroupAddon align="inline-end">
              <Spinner />
            </InputGroupAddon>
          )}
        </InputGroup>
      </div>

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Form</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden text-right md:table-cell">Questions</TableHead>
              <TableHead className="hidden text-right md:table-cell">Responses</TableHead>
              <TableHead className="hidden lg:table-cell">Updated</TableHead>
              <TableHead className="w-12 pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {forms.isPending ? (
              Array.from({ length: 4 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6} className="px-4">
                    <Skeleton className="h-9 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : forms.isError ? (
              <TableRow>
                <TableCell colSpan={6} className="px-4 py-10 text-center text-sm text-destructive">
                  {errorMessage(forms.error)}
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-16">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <span className="inline-flex size-11 items-center justify-center rounded-xl border bg-muted/50">
                      <FileTextIcon className="size-5 text-muted-foreground" />
                    </span>
                    <p className="font-medium">{q ? `No forms match “${q}”` : status === "active" ? "No forms yet" : `No ${TABS.find((t) => t.value === status)?.label.toLowerCase()} forms`}</p>
                    {!q && status === "active" && can("EDITOR") && (
                      <Button variant="outline" onClick={() => setCreating(true)}>
                        Create your first form
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((form) => (
                <TableRow key={form.id} className="group">
                  <TableCell className="max-w-0 pl-4 sm:max-w-none">
                    <Link href={workspacePath(workspace.slug, `/forms/${form.id}/edit`)} className="block truncate font-medium underline-offset-4 hover:underline">
                      {form.title}
                    </Link>
                    <span className="text-xs text-muted-foreground">{form.type ?? "Form"}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={form.status} />
                      {form.hasUnpublishedChanges && (
                        <Badge variant="outline" className="text-xs font-normal">
                          Unpublished changes
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">{form.questionCount}</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">
                    <Link href={workspacePath(workspace.slug, `/forms/${form.id}/responses`)} className="underline-offset-4 hover:underline">
                      {form.responseCount}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">
                    {formatRelative(form.updatedAt)}
                    {form.updatedBy.name && <> by {form.updatedBy.name}</>}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <FormActionsMenu form={form} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {forms.hasNextPage && (
        <Button variant="outline" className="self-center" disabled={forms.isFetchingNextPage} onClick={() => forms.fetchNextPage()}>
          {forms.isFetchingNextPage && <Spinner data-icon="inline-start" />}
          Load more
        </Button>
      )}
    </div>
  )
}
