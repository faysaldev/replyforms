"use client"

import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core"
import { ListTodoIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Board, BOARD_COLUMN } from "@/components/app/board"
import { TagChip } from "@/components/app/tag-input"
import { UserAvatar } from "@/components/app/user-avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { personName } from "@/features/responses/components/assignee"
import { errorMessage } from "@/lib/api/errors"
import { formatRelative } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useLeadBoard, useMoveLead } from "../api"
import { LEAD_STAGES, leadName, type Lead, type LeadFilters, type LeadStage } from "../types"
import { LeadStageLabel } from "./lead-stage"

function Card({ lead: l, dragging }: { lead: Lead; dragging?: boolean }) {
  const title = leadName(l)
  const more = [l.company, l.email !== title ? l.email : null].filter(Boolean).join(" · ")
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-lg border bg-background p-3 text-left text-sm shadow-xs", dragging && "rotate-1 shadow-lg")}>
      <p className="line-clamp-2 font-medium break-words">{title}</p>
      {more && <p className="line-clamp-1 text-xs break-all text-muted-foreground">{more}</p>}
      {l.tags.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {l.tags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </span>
      )}
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {formatRelative(l.lastActiveAt)}
        {l.openTasks > 0 && (
          <span className="inline-flex items-center gap-0.5" aria-label={`${l.openTasks} open tasks`}>
            <ListTodoIcon className="size-3" aria-hidden /> {l.openTasks}
          </span>
        )}
        {l.owner && (
          <span className="ml-auto" title={`Looked after by ${personName(l.owner)}`}>
            <UserAvatar user={l.owner} className="size-5 rounded-full text-[10px]" />
          </span>
        )}
      </span>
    </div>
  )
}

function DraggableCard({ lead, disabled, onOpen }: { lead: Lead; disabled: boolean; onOpen: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: lead.id, data: { lead }, disabled })
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      onClick={onOpen}
      className={cn("block w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring", !disabled && "cursor-grab", isDragging && "opacity-40")}
    >
      <Card lead={lead} />
    </button>
  )
}

function Column({
  stage,
  total,
  leads,
  disabled,
  onOpen,
  onShowAll,
}: {
  stage: LeadStage
  total: number
  leads: Lead[]
  disabled: boolean
  onOpen: (id: string) => void
  onShowAll: () => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  return (
    <section
      ref={setNodeRef}
      aria-label={LEAD_STAGES.find((s) => s.id === stage)!.label}
      className={cn("flex flex-col rounded-xl border bg-muted/40 transition-colors", BOARD_COLUMN, isOver && "border-primary/50 bg-primary/5")}
    >
      <h2 className="flex items-center justify-between px-3 py-2.5 text-sm font-medium">
        <LeadStageLabel stage={stage} />
        <span className="text-xs text-muted-foreground tabular-nums">{total.toLocaleString("en")}</span>
      </h2>
      <div className="flex max-h-[calc(100svh-18rem)] min-h-40 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {leads.length === 0 && <p className="px-2 py-6 text-center text-xs text-muted-foreground">Nobody here</p>}
        {leads.map((l) => (
          <DraggableCard key={l.id} lead={l} disabled={disabled} onOpen={() => onOpen(l.id)} />
        ))}
        {total > leads.length && (
          <Button variant="ghost" size="sm" onClick={onShowAll}>
            Show all {total.toLocaleString("en")}
          </Button>
        )}
      </div>
    </section>
  )
}

/** The sales pipeline. From the keyboard, open a contact and pick its stage. */
export function LeadBoard({
  filters,
  editable,
  onOpen,
  onShowStage,
}: {
  filters: LeadFilters
  editable: boolean
  onOpen: (id: string) => void
  onShowStage: (stage: LeadStage) => void
}) {
  const board = useLeadBoard(filters, true)
  const move = useMoveLead(filters)
  const [active, setActive] = useState<Lead | null>(null)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }))

  if (board.isError) return <p className="text-sm text-destructive">{errorMessage(board.error)}</p>
  if (!board.data) return <Skeleton className="h-64 rounded-xl" />
  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => setActive((e.active.data.current as { lead: Lead }).lead)}
      onDragCancel={() => setActive(null)}
      onDragEnd={({ active: card, over }) => {
        setActive(null)
        const { lead } = card.data.current as { lead: Lead }
        if (over && over.id !== lead.stage) move(lead, over.id as LeadStage, (e) => toast.error(errorMessage(e)))
      }}
    >
      <Board dragging={active !== null}>
        {board.data.map((c) => (
          <Column key={c.stage} {...c} disabled={!editable} onOpen={onOpen} onShowAll={() => onShowStage(c.stage)} />
        ))}
      </Board>
      <DragOverlay dropAnimation={null}>{active && <Card lead={active} dragging />}</DragOverlay>
    </DndContext>
  )
}
