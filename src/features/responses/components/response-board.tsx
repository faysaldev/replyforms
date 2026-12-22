"use client"

import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core"
import { MessageSquareTextIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { TagChip } from "@/components/app/tag-input"
import { UserAvatar } from "@/components/app/user-avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useSubmissions } from "../api"
import { answerText } from "../format"
import { useReview } from "../review"
import { STAGES, type ResponseColumn, type ResponseFilters, type Stage, type Submission } from "../types"
import { useHiddenResponses } from "../undo"
import { personName } from "./assignee"
import { StageLabel } from "./stage"

const TITLES = new Set<ResponseColumn["type"]>(["short_text", "email", "phone", "url"])
const LINES = 2

/** What a card shows: the first name-like answer, then the next few. */
export function cardText(columns: ResponseColumn[], s: Submission) {
  const answered = columns
    .filter((c) => !c.sensitive && !c.computed)
    .flatMap((c) => {
      const text = answerText(c, s.answers[c.fieldId])
      return text ? [{ id: c.fieldId, type: c.type, label: c.label, text }] : []
    })
  const title = answered.find((a) => TITLES.has(a.type)) ?? answered[0]
  return { title: title?.text ?? "Response without answers", lines: answered.filter((a) => a !== title).slice(0, LINES) }
}

function Card({ submission: s, columns, dragging }: { submission: Submission; columns: ResponseColumn[]; dragging?: boolean }) {
  const { title, lines } = cardText(columns, s)
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-lg border bg-background p-3 text-left text-sm shadow-xs", dragging && "rotate-1 shadow-lg")}>
      <p className="line-clamp-2 font-medium break-words">{title}</p>
      {lines.map((l) => (
        <p key={l.id} className="line-clamp-1 text-xs break-words text-muted-foreground">
          {l.label}: {l.text}
        </p>
      ))}
      {s.tags.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {s.tags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </span>
      )}
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {formatRelative(s.createdAt)}
        {s.noteCount > 0 && (
          <span className="inline-flex items-center gap-0.5" aria-label={`${s.noteCount} notes`}>
            <MessageSquareTextIcon className="size-3" aria-hidden /> {s.noteCount}
          </span>
        )}
        {s.assignee && (
          <span className="ml-auto" title={`Assigned to ${personName(s.assignee)}`}>
            <UserAvatar user={s.assignee} className="size-5 rounded-full text-[10px]" />
          </span>
        )}
      </span>
    </div>
  )
}

function DraggableCard({ submission, columns, disabled, onOpen }: { submission: Submission; columns: ResponseColumn[]; disabled: boolean; onOpen: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: submission.id, data: submission, disabled })
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      onClick={onOpen}
      className={cn("block w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring", !disabled && "cursor-grab", isDragging && "opacity-40")}
    >
      <Card submission={submission} columns={columns} />
    </button>
  )
}

function Column({ formId, filters, stage, disabled, onOpen }: { formId: string; filters: ResponseFilters; stage: Stage; disabled: boolean; onOpen: (id: string) => void }) {
  const list = useSubmissions(
    formId,
    useMemo(() => ({ ...filters, stage }), [filters, stage]),
  )
  const hidden = useHiddenResponses()
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  const rows = list.data?.pages.flatMap((p) => p.submissions).filter((s) => !hidden.has(s.id)) ?? []
  const columns = list.data?.pages[0]?.columns ?? []

  return (
    <section
      ref={setNodeRef}
      aria-label={STAGES.find((s) => s.id === stage)!.label}
      className={cn("flex w-72 shrink-0 flex-col rounded-xl border bg-muted/40 transition-colors", isOver && "border-primary/50 bg-primary/5")}
    >
      <h2 className="flex items-center justify-between px-3 py-2.5 text-sm font-medium">
        <StageLabel stage={stage} />
        <span className="text-xs text-muted-foreground tabular-nums">{list.data?.pages[0]?.total.toLocaleString("en")}</span>
      </h2>
      <div className="flex max-h-[calc(100svh-20rem)] min-h-40 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {list.isPending ? (
          <Skeleton className="h-24" />
        ) : list.isError ? (
          <p className="p-2 text-sm text-destructive">{errorMessage(list.error)}</p>
        ) : rows.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">Nothing here</p>
        ) : (
          rows.map((s) => <DraggableCard key={s.id} submission={s} columns={columns} disabled={disabled} onOpen={() => onOpen(s.id)} />)
        )}
        {list.hasNextPage && (
          <Button variant="ghost" size="sm" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            {list.isFetchingNextPage && <Spinner data-icon="inline-start" />} Load more
          </Button>
        )}
      </div>
    </section>
  )
}

/** Responses by stage. Cards are dragged between columns; from the keyboard, open one and pick its stage. */
export function ResponseBoard({ formId, filters, editable, onOpen }: { formId: string; filters: ResponseFilters; editable: boolean; onOpen: (id: string) => void }) {
  const review = useReview(formId)
  const [active, setActive] = useState<Submission | null>(null)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }))
  const base = useMemo(() => ({ ...filters, stage: undefined }), [filters])
  const columns =
    useSubmissions(
      formId,
      useMemo(() => ({ ...base, stage: active?.stage ?? "new" }), [base, active]),
    ).data?.pages[0]?.columns ?? []

  const onDragStart = (e: DragStartEvent) => setActive(e.active.data.current as Submission)
  const onDragEnd = ({ active: card, over }: DragEndEvent) => {
    setActive(null)
    const s = card.data.current as Submission
    if (over && over.id !== s.stage) review.mutate({ id: s.id, change: { stage: over.id as Stage } }, { onError: (e) => toast.error(errorMessage(e)) })
  }

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {STAGES.map((s) => (
          <Column key={s.id} formId={formId} filters={base} stage={s.id} disabled={!editable} onOpen={onOpen} />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>{active && <Card submission={active} columns={columns} dragging />}</DragOverlay>
    </DndContext>
  )
}
