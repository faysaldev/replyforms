"use client"

import { useState } from "react"
import { toast } from "sonner"
import { SubmitButton } from "@/components/app/submit-button"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AssigneeSelect } from "@/features/responses/components/assignee"
import type { Person } from "@/features/responses/review"
import { useWorkspace } from "@/features/workspaces/context"
import { ApiError, errorMessage } from "@/lib/api/errors"
import { useDeleteTask, useSaveTask, type Task, type TaskType } from "../api"
import { fromLocalInput, reminderOf, REMINDERS, remindAtFor, toLocalInput, type ReminderId } from "../reminders"
import { TASK_TYPES } from "../types"

export interface TaskAbout {
  leadId?: string
  submissionId?: string
}

const QUICK_DATES = [
  { label: "Today", days: 0, hour: 17 },
  { label: "Tomorrow", days: 1, hour: 9 },
  { label: "In a week", days: 7, hour: 9 },
]
/** For the date box, in this person's own time. Late in the day, "today" is the end of it. */
function quickDate({ days, hour }: { days: number; hour: number }): string {
  const at = new Date()
  const late = days === 0 && at.getHours() >= hour
  at.setDate(at.getDate() + days)
  at.setHours(late ? 23 : hour, late ? 59 : 0, 0, 0)
  return toLocalInput(at.toISOString())
}

function TaskForm({ task, about, onDone }: { task: Task | null; about?: TaskAbout; onDone: () => void }) {
  const { user, can } = useWorkspace()
  const save = useSaveTask()
  const remove = useDeleteTask()
  const [title, setTitle] = useState(task?.title ?? "")
  const [notes, setNotes] = useState(task?.notes ?? "")
  const [type, setType] = useState<TaskType>(task?.type ?? "todo")
  const [assignee, setAssignee] = useState<Person | null>(task ? task.assignee : { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl })
  const [due, setDue] = useState(toLocalInput(task?.dueAt ?? null))
  const [reminder, setReminder] = useState<ReminderId>(task ? reminderOf(task.dueAt, task.remindAt) : "0")
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = () => {
    const dueAt = fromLocalInput(due)
    save.mutate(
      { id: task?.id, ...about, title, notes: notes.trim() || null, type, assigneeId: assignee?.id ?? null, dueAt, remindAt: remindAtFor(reminder, dueAt, task?.remindAt ?? null) },
      {
        onSuccess: onDone,
        onError: (e) => {
          const issues = e instanceof ApiError ? e.fieldIssues : []
          if (issues.length) setErrors(Object.fromEntries(issues.map((i) => [i.path, i.message])))
          else toast.error(errorMessage(e))
        },
      },
    )
  }
  const canDelete = task && (can("EDITOR") || task.createdBy?.id === user.id)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <FieldGroup className="gap-4">
        <Field data-invalid={errors.title ? true : undefined}>
          <FieldLabel htmlFor="task-title">What has to be done?</FieldLabel>
          <Input
            id="task-title"
            maxLength={200}
            placeholder="e.g. Call about the quote"
            autoFocus
            value={title}
            aria-invalid={errors.title ? true : undefined}
            onChange={(e) => setTitle(e.target.value)}
          />
          {errors.title && <FieldError>{errors.title}</FieldError>}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="task-type">Type</FieldLabel>
            <Select value={type} onValueChange={(v) => setType(v as TaskType)}>
              <SelectTrigger id="task-type" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_TYPES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <t.icon /> {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field data-invalid={errors.assigneeId ? true : undefined}>
            <FieldLabel htmlFor="task-person">Who does it?</FieldLabel>
            <AssigneeSelect id="task-person" value={assignee} onChange={setAssignee} />
            {errors.assigneeId && <FieldError>{errors.assigneeId}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="task-due">Due</FieldLabel>
            <Input id="task-due" type="datetime-local" className="h-8" value={due} onChange={(e) => setDue(e.target.value)} />
            <div role="group" aria-label="Quick dates" className="flex flex-wrap gap-1">
              {QUICK_DATES.map((q) => (
                <button key={q.label} type="button" className="rounded-full border px-2 py-0.5 text-xs hover:bg-muted pointer-coarse:py-1.5" onClick={() => setDue(quickDate(q))}>
                  {q.label}
                </button>
              ))}
            </div>
          </Field>
          <Field>
            <FieldLabel htmlFor="task-reminder">Remind by app and email</FieldLabel>
            <Select value={due ? reminder : "none"} onValueChange={(v) => setReminder(v as ReminderId)} disabled={!due}>
              <SelectTrigger id="task-reminder" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REMINDERS.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label}
                  </SelectItem>
                ))}
                {reminder === "kept" && <SelectItem value="kept">As set before</SelectItem>}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="task-notes">Notes</FieldLabel>
          <Textarea id="task-notes" rows={3} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={remove.isPending}
              onClick={() => remove.mutate(task.id, { onSuccess: onDone, onError: (e) => toast.error(errorMessage(e)) })}
            >
              Delete
            </Button>
          )}
          <SubmitButton className="ml-auto" pending={save.isPending}>
            {task ? "Save" : "Add task"}
          </SubmitButton>
        </div>
      </FieldGroup>
    </form>
  )
}

/** `editing`: a task, or "new". */
export function TaskDialog({ editing, about, onClose }: { editing: Task | "new" | null; about?: TaskAbout; onClose: () => void }) {
  return (
    <Dialog open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing === "new" ? "New task" : "Task"}</DialogTitle>
          <DialogDescription>Whoever you give it to gets a notification.</DialogDescription>
        </DialogHeader>
        {editing && <TaskForm task={editing === "new" ? null : editing} about={about} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  )
}
