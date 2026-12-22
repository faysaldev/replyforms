"use client"

import { HistoryIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatDateTime, formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { useAutomationRuns, useDeleteAutomation, useToggleAutomation, type Automation } from "../api"
import { ACTION_LABELS } from "../describe"

const STATUS = { running: ["Running", "outline"], done: ["Done", "secondary"], failed: ["Failed", "destructive"] } as const

function Runs({ automation: a }: { automation: Automation }) {
  const { workspace } = useWorkspace()
  const runs = useAutomationRuns(a.id)
  if (runs.isPending) return <Skeleton className="h-32" />
  if (runs.isError) return <p className="text-sm text-destructive">{errorMessage(runs.error)}</p>
  if (runs.data.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">It hasn&apos;t run yet. It runs with the next response that matches.</p>
  return (
    <ul className="divide-y rounded-lg border">
      {runs.data.map((r) => {
        const [label, variant] = STATUS[r.status]
        return (
          <li key={r.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
            <Badge variant={variant} className="mt-0.5 shrink-0">
              {label}
            </Badge>
            <div className="min-w-0 flex-1">
              <p>
                {formatDateTime(r.createdAt)}{" "}
                <Link
                  className="text-muted-foreground underline underline-offset-4"
                  href={workspacePath(workspace.slug, `/forms/${a.formId}/responses?status=all&response=${r.submissionId}`)}
                >
                  Open response
                </Link>
              </p>
              {r.results.map((x, i) =>
                x && !x.ok ? (
                  <p key={i} className="text-xs break-words text-destructive">
                    {ACTION_LABELS[x.type]}: {x.error ?? "failed"}
                  </p>
                ) : null,
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function AutomationRow({ automation: a, sentence, onEdit }: { automation: Automation; sentence: string; onEdit: () => void }) {
  const { can } = useWorkspace()
  const editor = can("EDITOR")
  const toggle = useToggleAutomation()
  const remove = useDeleteAutomation()
  const [history, setHistory] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const onError = (e: unknown) => toast.error(errorMessage(e))
  const enabled = toggle.isPending ? toggle.variables.enabled : a.enabled

  return (
    <li className="flex items-start gap-3 rounded-xl border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {editor ? (
            <button type="button" className="text-left underline-offset-4 max-md:py-2 hover:underline" onClick={onEdit}>
              {a.name}
            </button>
          ) : (
            a.name
          )}
          {!enabled && <Badge variant="outline">Paused</Badge>}
        </p>
        <p className="mt-0.5 text-sm break-words text-muted-foreground">{sentence}</p>
        {a.problem && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-destructive">
            <TriangleAlertIcon className="size-4 shrink-0" /> {a.problem}
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {a.lastRunAt ? (
            <>
              Ran {a.runs === 1 ? "once" : `${a.runs.toLocaleString("en")} times`}, last {formatRelative(a.lastRunAt)}
              {a.lastRunFailed && <span className="text-destructive">, and it failed</span>}
            </>
          ) : (
            "Hasn't run yet"
          )}
        </p>
      </div>
      {editor && (
        <Switch
          aria-label={`${a.name}: ${enabled ? "on" : "paused"}`}
          checked={enabled}
          disabled={toggle.isPending}
          onCheckedChange={(on) => toggle.mutate({ id: a.id, enabled: on }, { onError })}
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Options for ${a.name}`}>
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setHistory(true)}>
            <HistoryIcon /> Run history
          </DropdownMenuItem>
          {editor && (
            <>
              <DropdownMenuItem onSelect={onEdit}>
                <PencilIcon /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                <Trash2Icon /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={history} onOpenChange={setHistory}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Run history</DialogTitle>
            <DialogDescription>{a.name}</DialogDescription>
          </DialogHeader>
          <Runs automation={a} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete “${a.name}”?`}
        description="It stops running, and its history is deleted. Responses it already changed stay as they are."
        action="Delete"
        pending={remove.isPending}
        onConfirm={() => remove.mutate(a.id, { onSuccess: () => toast.success("Automation deleted"), onError })}
      />
    </li>
  )
}
