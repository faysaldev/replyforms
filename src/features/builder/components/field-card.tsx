"use client"

import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, GripVerticalIcon, Trash2Icon } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { FormField } from "@/features/forms/types"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { FieldControl } from "../fields/field-control"
import { FIELD_REGISTRY } from "../fields/registry"
import { duplicateField, nudgeField, removeField } from "../lib/definition"
import type { DragData } from "../lib/dnd"
import { useBuilder, useBuilderStoreApi } from "../store"

function ToolButton({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation()
            onClick()
          }}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function InsertLine() {
  return <div className="pointer-events-none absolute inset-x-0 -top-2.5 h-0.5 rounded-full bg-primary" aria-hidden />
}

export function FieldCard({ field, pageId, index, count }: { field: FormField; pageId: string; index: number; count: number }) {
  const store = useBuilderStoreApi()
  const { readOnly, dropIndicator, insertingDrag } = useBuilderContext()
  const selected = useBuilder((s) => s.selectedId === field.id)
  const issues = useBuilder((s) => s.issues[field.id])
  const conditional = useBuilder((s) => (s.def.logic ?? []).some((r) => r.targetFieldId === field.id))
  const meta = FIELD_REGISTRY[field.type]
  const data: DragData = { kind: "field", fieldId: field.id, pageId }
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
    data,
    disabled: readOnly,
  })

  const apply = store.getState().apply
  const marker = dropIndicator && "fieldId" in dropIndicator && dropIndicator.fieldId === field.id && insertingDrag ? dropIndicator : null
  const isLayout = !meta.input
  const labelId = `answer-${field.id}-label`

  return (
    <div
      ref={setNodeRef}
      id={`field-${field.id}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("relative", isDragging && "z-10 opacity-40")}
    >
      {marker && !marker.after && <InsertLine />}
      <div
        role={readOnly ? undefined : "button"}
        tabIndex={readOnly ? undefined : 0}
        aria-pressed={readOnly ? undefined : selected}
        aria-label={readOnly ? undefined : `Edit ${field.label || meta.label}`}
        onClick={() => !readOnly && store.getState().select(field.id)}
        onKeyDown={(e) => {
          if (!readOnly && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault()
            store.getState().select(field.id)
          }
        }}
        className={cn(
          "group/card relative rounded-xl border bg-card p-4 pl-9 shadow-xs transition-[border-color,box-shadow] outline-none",
          !readOnly && "cursor-pointer hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring/50",
          selected && "border-primary/60 ring-2 ring-primary/15",
          issues && "border-destructive/60",
        )}
      >
        {!readOnly && (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder ${field.label || meta.label}`}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-4 left-2 cursor-grab rounded p-0.5 text-muted-foreground/50 opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100 hover:text-foreground focus-visible:opacity-100 active:cursor-grabbing"
          >
            <GripVerticalIcon className="size-4" />
          </button>
        )}

        <div className="mb-3 flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {!isLayout && field.type !== "consent" && (
              <p id={labelId} className={cn("font-medium", !field.label.trim() && "text-muted-foreground italic")}>
                {field.label.trim() || (field.type === "hidden" ? "Parameter name" : "Untitled question")}
                {field.required && <span className="ml-0.5 text-destructive" aria-label="required">*</span>}
              </p>
            )}
            {!isLayout && field.description && <p className="mt-0.5 text-sm whitespace-pre-line text-muted-foreground">{field.description}</p>}
          </div>
          {conditional && (
            <span className="inline-flex shrink-0 items-center rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] text-violet-700 group-hover/card:hidden group-focus-within/card:hidden dark:bg-violet-950 dark:text-violet-300">
              Conditional
            </span>
          )}
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground group-hover/card:hidden group-focus-within/card:hidden">
            <meta.icon className="size-3" />
            {meta.label}
          </span>
          {!readOnly && (
            <div className="-my-1 hidden shrink-0 items-center group-hover/card:flex group-focus-within/card:flex">
              <ToolButton label="Move up" disabled={index === 0} onClick={() => apply((d) => nudgeField(d, field.id, -1))}>
                <ArrowUpIcon />
              </ToolButton>
              <ToolButton label="Move down" disabled={index === count - 1} onClick={() => apply((d) => nudgeField(d, field.id, 1))}>
                <ArrowDownIcon />
              </ToolButton>
              <ToolButton
                label="Duplicate (⌘D)"
                onClick={() => {
                  let copy: string | null = null
                  apply((d) => {
                    const r = duplicateField(d, field.id)
                    copy = r?.newId ?? null
                    return r?.def ?? d
                  })
                  if (copy) store.getState().select(copy)
                }}
              >
                <CopyIcon />
              </ToolButton>
              <ToolButton label="Delete" onClick={() => apply((d) => removeField(d, field.id), { select: selected ? null : undefined })}>
                <Trash2Icon />
              </ToolButton>
            </div>
          )}
        </div>

        {/* Inert preview of the real control: identical to what respondents see. */}
        <div className="pointer-events-none" inert>
          <FieldControl field={field} id={`answer-${field.id}`} disabled />
        </div>

        {issues && (
          <ul className="mt-3 space-y-0.5 text-sm text-destructive" role="alert">
            {issues.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </div>
      {marker && marker.after && <div className="pointer-events-none absolute inset-x-0 -bottom-2.5 h-0.5 rounded-full bg-primary" aria-hidden />}
    </div>
  )
}
