"use client"

import { ListTodoIcon, PlusIcon, SearchIcon } from "lucide-react"
import { useState } from "react"
import { EmptyState } from "@/components/app/empty-state"
import { FilterSelect } from "@/components/app/filter-select"
import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { personName, usePeople } from "@/features/responses/components/assignee"
import { useWorkspace } from "@/features/workspaces/context"
import { useUrlParams, useUrlSearch } from "@/hooks/use-url-params"
import { errorMessage } from "@/lib/api/errors"
import { useTasks, type Task } from "../api"
import { TaskDialog } from "./task-dialog"
import { TaskRow } from "./task-row"

const VIEWS = ["open", "overdue", "done"] as const
const EMPTY = { open: "Nothing to do", overdue: "Nothing is overdue", done: "Nothing done yet" }

export function TasksView() {
  const { user, can } = useWorkspace()
  const people = usePeople()
  const url = useUrlParams()
  const { params, setParams } = url
  const { search, setSearch, q } = useUrlSearch(url)
  const view = VIEWS.find((v) => v === params.get("view")) ?? "open"
  const assignee = params.get("assignee") ?? undefined
  const tasks = useTasks({ view, assignee, q: q || undefined })
  const rows = tasks.data?.pages.flatMap((p) => p.tasks) ?? []
  const overdue = tasks.data?.pages[0]?.overdue ?? 0
  const [editing, setEditing] = useState<Task | "new" | null>(null)

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="Tasks"
        description="Follow-ups for your team, on their own or about a contact or response."
        actions={
          can("REVIEWER") && (
            <Button onClick={() => setEditing("new")}>
              <PlusIcon data-icon="inline-start" /> New task
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={view} onValueChange={(v) => setParams({ view: v === "open" ? null : v })}>
          <TabsList>
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="overdue">Overdue {overdue > 0 && <Badge variant="destructive">{overdue > 99 ? "99+" : overdue}</Badge>}</TabsTrigger>
            <TabsTrigger value="done">Done</TabsTrigger>
          </TabsList>
        </Tabs>
        <InputGroup className="h-8 w-full sm:w-56">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" />
        </InputGroup>
        <FilterSelect
          label="Assigned to"
          any="Everyone's"
          value={assignee}
          options={[{ id: "me", label: "Mine" }, { id: "none", label: "Nobody's" }, ...people.filter((p) => p.id !== user.id).map((p) => ({ id: p.id, label: personName(p) }))]}
          onChange={(v) => setParams({ assignee: v })}
        />
      </div>
      {tasks.isError ? (
        <p className="text-sm text-destructive">{errorMessage(tasks.error)}</p>
      ) : tasks.isPending ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : rows.length === 0 ? (
        <EmptyState icon={ListTodoIcon} title={EMPTY[view]}>
          {view === "open" && "Add tasks here, on a contact or on a response. Automations can add them for every new response too."}
        </EmptyState>
      ) : (
        <ul className="divide-y rounded-xl border">
          {rows.map((t) => (
            <TaskRow key={t.id} task={t} linked onEdit={() => setEditing(t)} />
          ))}
        </ul>
      )}
      {tasks.hasNextPage && (
        <Button variant="outline" className="self-center" disabled={tasks.isFetchingNextPage} onClick={() => void tasks.fetchNextPage()}>
          {tasks.isFetchingNextPage && <Spinner data-icon="inline-start" />} Load more
        </Button>
      )}
      <TaskDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
