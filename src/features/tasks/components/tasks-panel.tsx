"use client"

import { PlusIcon } from "lucide-react"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspace } from "@/features/workspaces/context"
import { errorMessage } from "@/lib/api/errors"
import { useTasks, type Task } from "../api"
import { TaskDialog, type TaskAbout } from "./task-dialog"
import { TaskRow } from "./task-row"

/** Open tasks about one contact or response, with a way to add one. */
export function TasksPanel(about: TaskAbout) {
  const { can } = useWorkspace()
  const titleId = useId()
  const tasks = useTasks(about)
  const [editing, setEditing] = useState<Task | "new" | null>(null)
  const rows = tasks.data?.pages.flatMap((p) => p.tasks) ?? []
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 id={titleId} className="text-sm font-semibold">
          Tasks
        </h3>
        {can("REVIEWER") && (
          <Button variant="ghost" size="sm" onClick={() => setEditing("new")}>
            <PlusIcon data-icon="inline-start" /> Add task
          </Button>
        )}
      </div>
      {tasks.isPending ? (
        <Skeleton className="h-10" />
      ) : tasks.isError ? (
        <p className="text-sm text-destructive">{errorMessage(tasks.error)}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing to do.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {rows.map((t) => (
            <TaskRow key={t.id} task={t} onEdit={() => setEditing(t)} />
          ))}
        </ul>
      )}
      <TaskDialog editing={editing} about={about} onClose={() => setEditing(null)} />
    </section>
  )
}
