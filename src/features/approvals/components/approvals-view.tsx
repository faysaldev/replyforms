"use client"

import { StampIcon } from "lucide-react"
import Link from "next/link"
import { EmptyState } from "@/components/app/empty-state"
import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useWorkspace } from "@/features/workspaces/context"
import { useUrlParams } from "@/hooks/use-url-params"
import { errorMessage } from "@/lib/api/errors"
import { workspacePath } from "@/lib/navigation"
import { useApprovals, type ApprovalFilter } from "../api"
import { ApprovalCard } from "./approval-card"

const TABS: { id: ApprovalFilter; label: string; empty: string }[] = [
  { id: "mine", label: "Waiting for me", empty: "Nothing waits for you" },
  { id: "pending", label: "All open", empty: "Nothing is waiting" },
  { id: "finished", label: "Finished", empty: "Nothing finished yet" },
]

export function ApprovalsView() {
  const { workspace } = useWorkspace()
  const { params, setParams } = useUrlParams()
  const tab = TABS.find((t) => t.id === params.get("view")) ?? TABS[0]!
  const list = useApprovals(tab.id)
  const rows = list.data?.pages.flatMap((p) => p.approvals) ?? []
  const waiting = list.data?.pages[0]?.waitingForMe ?? 0

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader title="Approvals" description="Responses that need a yes or no." />
      <Tabs value={tab.id} onValueChange={(v) => setParams({ view: v === "mine" ? null : v })}>
        <TabsList>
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
        <ul className="flex flex-col gap-3">
          {rows.map((a) => (
            <li key={a.id}>
              <ApprovalCard
                approval={a}
                heading={
                  <>
                    <h2 className="font-medium break-words">
                      {a.canOpen ? (
                        <Link className="underline-offset-4 hover:underline" href={workspacePath(workspace.slug, `/forms/${a.form.id}/responses?response=${a.submissionId}`)}>
                          {a.respondent ?? "Response without a name"}
                        </Link>
                      ) : (
                        (a.respondent ?? "Response without a name")
                      )}
                    </h2>
                    <p className="break-words">{a.form.title}</p>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button variant="outline" className="self-center" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {list.isFetchingNextPage && <Spinner data-icon="inline-start" />} Load more
        </Button>
      )}
    </div>
  )
}
