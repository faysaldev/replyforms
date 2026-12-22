"use client"

import { StampIcon } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/app/empty-state"
import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useUrlParams } from "@/hooks/use-url-params"
import { errorMessage } from "@/lib/api/errors"
import { useApprovals, type ApprovalFilter } from "../api"
import { ApprovalItem } from "./approval-item"
import { DecideMany, MAX_DECIDE } from "./decide-many"

const TABS: { id: ApprovalFilter; label: string; empty: string }[] = [
  { id: "mine", label: "Waiting for me", empty: "Nothing waits for you" },
  { id: "pending", label: "All open", empty: "Nothing is waiting" },
  { id: "finished", label: "Finished", empty: "Nothing finished yet" },
]

export function ApprovalsView() {
  const { params, setParams } = useUrlParams()
  const tab = TABS.find((t) => t.id === params.get("view")) ?? TABS[0]!
  const open = params.get("open")
  const list = useApprovals(tab.id)
  const rows = list.data?.pages.flatMap((p) => p.approvals) ?? []
  const waiting = list.data?.pages[0]?.waitingForMe ?? 0
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())

  // Answered ones leave the list, and with it the selection.
  const mine = rows.filter((a) => a.waitingForMe).map((a) => a.id)
  const selected = mine.filter((id) => ticked.has(id)).slice(0, MAX_DECIDE)
  const pickable = mine.slice(0, MAX_DECIDE)
  const tick = (id: string, on: boolean) =>
    setTicked((before) => {
      const next = new Set(before)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader title="Approvals" description="Responses that need a yes or no." />
      <Tabs value={tab.id} onValueChange={(v) => setParams({ view: v === "mine" ? null : v, open: null })}>
        <TabsList className="max-sm:w-full">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              {t.label} {t.id === "mine" && waiting > 0 && <Badge>{waiting}</Badge>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {list.isError ? (
        <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
      ) : list.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState icon={StampIcon} title={tab.empty}>
          Set up who approves in a form&apos;s settings, under Approval.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {selected.length > 0 ? (
            <DecideMany ids={selected} onDone={() => setTicked(new Set())} />
          ) : (
            pickable.length > 1 && (
              <Label className="min-h-11 border-b px-4 font-normal text-muted-foreground">
                <Checkbox checked={false} onCheckedChange={() => setTicked(new Set(pickable))} />
                Select {pickable.length} to decide at once
              </Label>
            )
          )}
          <ul className="divide-y">
            {rows.map((a) => (
              <li key={a.id}>
                <ApprovalItem
                  approval={a}
                  open={open === a.id || (rows.length === 1 && open !== "none")}
                  onOpenChange={(on) => setParams({ open: on ? a.id : rows.length === 1 ? "none" : null })}
                  selected={ticked.has(a.id)}
                  onSelect={a.waitingForMe ? (on) => tick(a.id, on) : undefined}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      {list.hasNextPage && (
        <Button variant="outline" className="self-center" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {list.isFetchingNextPage && <Spinner data-icon="inline-start" />} Load more
        </Button>
      )}
    </div>
  )
}
