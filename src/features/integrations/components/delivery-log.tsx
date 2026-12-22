"use client"

import { RotateCwIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatDateTime } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useDeliveries, useResendDelivery, type Integration } from "../api"

/** Every delivery of one integration, with why it failed and a way to send it again. */
export function DeliveryLog({ formId, integration }: { formId: string; integration: Integration }) {
  const { workspace } = useWorkspace()
  const [failed, setFailed] = useState(false)
  const log = useDeliveries(integration.id, failed)
  const resend = useResendDelivery(formId, integration.id)
  const rows = log.data?.pages.flatMap((p) => p.deliveries) ?? []

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Tabs value={failed ? "failed" : "all"} onValueChange={(v) => setFailed(v === "failed")}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="failed">Failed</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button variant="ghost" size="sm" disabled={log.isFetching} onClick={() => void log.refetch()}>
          {log.isFetching ? <Spinner data-icon="inline-start" /> : <RotateCwIcon data-icon="inline-start" />} Refresh
        </Button>
      </div>
      {log.isPending ? (
        <Skeleton className="h-32" />
      ) : log.isError ? (
        <p className="text-sm text-destructive">{errorMessage(log.error)}</p>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{failed ? "No failed deliveries in the last 30 days." : "Nothing has been sent in the last 30 days."}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {rows.map((d) => (
            <li key={d.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
              <Badge variant={d.ok ? "secondary" : "destructive"} className="mt-0.5 shrink-0">
                {d.ok ? "Sent" : "Failed"}
                {d.status ? ` ${d.status}` : ""}
              </Badge>
              <div className="min-w-0 flex-1">
                <p>
                  {formatDateTime(d.createdAt)}
                  <span className="text-muted-foreground">
                    {" "}
                    · {d.durationMs.toLocaleString("en")} ms
                    {d.attempt > 1 && ` · try ${d.attempt}`}
                    {" · "}
                    {d.submissionId ? (
                      <Link className="underline underline-offset-4" href={workspacePath(workspace.slug, `/forms/${formId}/responses?status=all&response=${d.submissionId}`)}>
                        Open response
                      </Link>
                    ) : (
                      "Test"
                    )}
                  </span>
                </p>
                {d.error && <p className={d.ok ? "text-xs break-words text-muted-foreground" : "text-xs break-words text-destructive"}>{d.error}</p>}
              </div>
              {d.submissionId && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={resend.isPending}
                  onClick={() =>
                    resend.mutate(d.id, {
                      onSuccess: (r) => (r.ok ? toast.success("Sent again") : toast.error(`Failed again: ${r.error}`)),
                      onError: (e) => toast.error(errorMessage(e)),
                    })
                  }
                >
                  {resend.isPending && resend.variables === d.id && <Spinner data-icon="inline-start" />} Send again
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {log.hasNextPage && (
        <Button variant="outline" size="sm" className="self-center" disabled={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>
          {log.isFetchingNextPage && <Spinner data-icon="inline-start" />} Load more
        </Button>
      )}
    </div>
  )
}
