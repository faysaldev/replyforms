"use client"

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon } from "lucide-react"
import { useId } from "react"
import { Button } from "@/components/ui/button"
import type { FieldOption } from "@/features/forms/types"
import { fill, useI18n } from "@/features/i18n/context"
import { cn } from "@/lib/utils"
import type { ControlProps } from "./types"

function Row({
  option,
  index,
  count,
  ranked,
  disabled,
  onMove,
}: {
  option: FieldOption
  index: number
  count: number
  ranked: boolean
  disabled?: boolean
  onMove: (to: number) => void
}) {
  const { m } = useI18n()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: option.id, disabled })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("flex items-center gap-2 rounded-lg border bg-background py-1.5 ps-1 pe-2", isDragging && "relative z-10 shadow-lg")}
    >
      <span
        {...attributes}
        {...listeners}
        aria-label={option.label}
        className={cn("touch-none rounded p-1.5 text-muted-foreground", !disabled && "cursor-grab active:cursor-grabbing")}
      >
        <GripVerticalIcon className="size-4" />
      </span>
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
          ranked ? "bg-primary text-primary-foreground" : "border text-muted-foreground",
        )}
      >
        {ranked ? index + 1 : "–"}
      </span>
      <span className="min-w-0 flex-1 break-words">{option.label || "Empty option"}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled || (ranked && index === 0)}
        aria-label={fill(m.moveUp, { item: option.label })}
        onClick={() => onMove(Math.max(0, index - 1))}
      >
        <ArrowUpIcon />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled || (ranked && index === count - 1)}
        aria-label={fill(m.moveDown, { item: option.label })}
        onClick={() => onMove(Math.min(count - 1, index + 1))}
      >
        <ArrowDownIcon />
      </Button>
    </li>
  )
}

/** Until the respondent moves something there is no answer: the shown order isn't their opinion yet. */
export function RankingControl({ field, id, value, onChange, onBlur, disabled, controlRef }: ControlProps) {
  const { m } = useI18n()
  const dndId = useId()
  const options = field.options ?? []
  const answer = Array.isArray(value) ? (value as string[]) : []
  const ranked = answer.length > 0
  const order = [...answer.filter((x) => options.some((o) => o.id === x)), ...options.map((o) => o.id).filter((x) => !answer.includes(x))]
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  const move = (from: number, to: number) => onChange?.(arrayMove(order, from, to))
  const onDragEnd = ({ active, over }: DragEndEvent) => over && move(order.indexOf(String(active.id)), order.indexOf(String(over.id)))

  return (
    <div
      ref={controlRef as React.Ref<HTMLDivElement>}
      id={id}
      tabIndex={-1}
      role="group"
      aria-labelledby={`${id}-label`}
      onBlur={onBlur}
      className="flex flex-col gap-2 outline-none"
    >
      <p className="text-xs text-muted-foreground print:hidden">{m.rankHint}</p>
      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy} disabled={disabled}>
          <ol className="flex flex-col gap-2">
            {order.map((optionId, i) => (
              <Row
                key={optionId}
                option={options.find((o) => o.id === optionId)!}
                index={i}
                count={order.length}
                ranked={ranked}
                disabled={disabled}
                onMove={(to) => move(i, to)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  )
}
