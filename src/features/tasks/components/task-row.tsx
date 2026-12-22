"use client"

import Link from "next/link"
import { toast } from "sonner"
import { UserAvatar } from "@/components/app/user-avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { personName } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { formatDateTime, formatRelative } from "@/lib/format"
import { workspacePath } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useTickTask, type Task } from "../api"
import { taskTypeOf } from "../types"

/** `linked`: also says what the task is about (left out where that is obvious). */
export function TaskRow({ task: t, linked, onEdit }: { task: Task; linked?: boolean; onEdit: () => void }) {
  const { workspace, user, can } = useWorkspace()
  const tick = useTickTask()
  // Shown at once; the refreshed list then moves or removes the row.
  const done = tick.isPending ? tick.variables.done : t.doneAt !== null
  const overdue = !done && t.dueAt !== null && new Date(t.dueAt) < new Date()
  const { icon: Icon, label } = taskTypeOf(t.type)
  const link = "underline-offset-4 hover:underline max-md:py-1.5"

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Checkbox
        className="mt-0.5"
        aria-label={`Done: ${t.title}`}
        checked={done}
        disabled={tick.isPending || !(can("REVIEWER") || t.assignee?.id === user.id)}
        onCheckedChange={(on) => tick.mutate({ id: t.id, done: on === true }, { onError: (e) => toast.error(errorMessage(e)) })}
      />
      <div className="min-w-0 flex-1">
        {can("REVIEWER") ? (
          <button type="button" onClick={onEdit} className={cn("text-left text-sm font-medium break-words max-md:pb-1.5", link, done && "text-muted-foreground line-through")}>
            {t.title}
          </button>
        ) : (
          <p className={cn("text-sm font-medium break-words", done && "text-muted-foreground line-through")}>{t.title}</p>
        )}
        {t.notes && <p className="line-clamp-2 text-sm break-words text-muted-foreground">{t.notes}</p>}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Icon className="size-3" aria-hidden /> {label}
          </span>
          {t.dueAt && (
            <time dateTime={t.dueAt} title={formatDateTime(t.dueAt)} className={cn(overdue && "font-medium text-destructive")}>
              {overdue ? "Overdue, was due" : "Due"} {formatRelative(t.dueAt)}
            </time>
          )}
          {t.doneAt && <span>Done {formatRelative(t.doneAt)}</span>}
          {linked && t.lead && (
            <Link className={link} href={workspacePath(workspace.slug, `/leads?contact=${t.lead.id}`)}>
              {t.lead.name}
            </Link>
          )}
          {linked && t.response && (
            <Link className={link} href={workspacePath(workspace.slug, `/forms/${t.response.formId}/responses?response=${t.response.id}`)}>
              Response to “{t.response.formTitle}”
            </Link>
          )}
        </p>
      </div>
      {t.assignee && (
        <span title={personName(t.assignee)}>
          <UserAvatar user={t.assignee} className="size-6 rounded-full text-[10px]" />
          <span className="sr-only">Assigned to {personName(t.assignee)}</span>
        </span>
      )}
    </li>
  )
}
