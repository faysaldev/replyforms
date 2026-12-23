"use client"

import { DownloadIcon, ScrollTextIcon, SearchIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { EmptyState } from "@/components/app/empty-state"
import { FilterSelect } from "@/components/app/filter-select"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { personName, usePeople } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { useDebounced } from "@/hooks/use-debounced"
import { errorMessage } from "@/lib/api/errors"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { downloadAuditLog, useAuditLog, type AuditEntry, type AuditFilters } from "../api"
import { AREAS, auditDetail, auditSentence } from "../describe"

/** One line: when, who did what. */
export function AuditLine({ entry: e, className }: { entry: AuditEntry; className?: string }) {
  const { before, name, after } = auditSentence(e)
  const detail = auditDetail(e)
  return (
    <li className={cn("flex flex-col gap-x-4 gap-y-0.5 py-2.5 text-sm sm:flex-row", className)}>
      <time dateTime={e.createdAt} className="shrink-0 text-xs text-muted-foreground tabular-nums sm:w-40 sm:pt-0.5">
        {formatDateTime(e.createdAt)}
      </time>{" "}
      <div className="min-w-0">
        <p className="break-words">
          <span className="font-medium">{e.actor?.name ?? "ReplyForms"}</span> {before}
          {name !== null && <span className="font-medium">{name}</span>}
          {after}
        </p>{" "}
        {detail && <p className="text-xs break-words text-muted-foreground">{detail}</p>}
      </div>
    </li>
  )
}

/** Who did what, newest first. */
export function AuditSettings() {
  const { workspace } = useWorkspace()
  const people = usePeople()
  const [filters, setFilters] = useState<AuditFilters>({})
  const [search, setSearch] = useState("")
  const q = useDebounced(search.trim(), 300)
  const [busy, setBusy] = useState(false)
  const query = { ...filters, q: q || undefined }
  const log = useAuditLog(query)
  const rows = log.data?.pages.flatMap((p) => p.entries) ?? []
  const set = (patch: Partial<AuditFilters>) => setFilters((f) => ({ ...f, ...patch }))
  const narrowed = Object.values(query).some(Boolean)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit log</CardTitle>
        <CardDescription>Who did what in this workspace. Kept for two years. Answers are never in it.</CardDescription>
        <CardAction>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void downloadAuditLog(workspace.id, query)
                .catch((e) => toast.error(errorMessage(e)))
                .finally(() => setBusy(false))
            }}
          >
            {busy ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />} CSV
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="h-8 w-full sm:w-52">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} placeholder="Search names" aria-label="Search names" />
          </InputGroup>
          <FilterSelect label="About" any="Everything" value={filters.area} options={AREAS} onChange={(v) => set({ area: (v as AuditFilters["area"]) ?? undefined })} />
          <FilterSelect
            label="Who"
            any="Anyone"
            value={filters.actor}
            options={[...people.map((p) => ({ id: p.id, label: personName(p) })), { id: "app", label: "ReplyForms itself" }]}
            onChange={(v) => set({ actor: v ?? undefined })}
          />
          <Input type="date" className="h-8 w-36" aria-label="From" max={filters.to} value={filters.from ?? ""} onChange={(e) => set({ from: e.target.value || undefined })} />
          <Input type="date" className="h-8 w-36" aria-label="Until" min={filters.from} value={filters.to ?? ""} onChange={(e) => set({ to: e.target.value || undefined })} />
        </div>
        {log.isError ? (
          <p className="text-sm text-destructive">{errorMessage(log.error)}</p>
        ) : log.isPending ? (
          <Skeleton className="h-64" />
        ) : rows.length === 0 ? (
          <EmptyState icon={ScrollTextIcon} title={narrowed ? "Nothing matches" : "Nothing yet"} />
        ) : (
          <ul className="divide-y">
            {rows.map((e) => (
              <AuditLine key={e.id} entry={e} />
            ))}
          </ul>
        )}
        {log.hasNextPage && (
          <Button variant="outline" className="self-center" disabled={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>
            {log.isFetchingNextPage && <Spinner data-icon="inline-start" />} Show older
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
