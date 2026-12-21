"use client"

import { useDraggable } from "@dnd-kit/core"
import { ChevronDownIcon, GripVerticalIcon, SearchIcon, SeparatorHorizontalIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import type { FieldType } from "@/features/forms/types"
import { cn } from "@/lib/utils"
import { useBuilderContext } from "../context"
import { FIELD_GROUPS, FIELD_REGISTRY, type FieldMeta } from "../fields/registry"
import { paletteDragId, type DragData } from "../lib/dnd"
import { readRecent } from "../lib/recent"

function PaletteItem({ meta, onAdd }: { meta: FieldMeta; onAdd: (type: FieldType) => void }) {
  const data: DragData = { kind: "palette", type: meta.type }
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: paletteDragId(meta.type), data })
  return (
    <li>
      <button
        ref={setNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        onClick={() => onAdd(meta.type)}
        aria-label={`Add ${meta.label}`}
        className={cn(
          "group/item flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
          isDragging && "opacity-40",
        )}
      >
        <meta.icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1">{meta.label}</span>
        <GripVerticalIcon className="size-4 text-muted-foreground/60 opacity-0 transition-opacity group-hover/item:opacity-100" aria-hidden />
      </button>
    </li>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Collapsible defaultOpen>
      <CollapsibleTrigger className="group/trigger flex w-full items-center justify-between px-2.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
        {title}
        <ChevronDownIcon className="size-4 transition-transform group-data-[state=closed]/trigger:-rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="pb-2">{children}</ul>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** "Elements" tab: search, recently used, then every field type by group. Click or drag to add. */
export function ElementPalette({ onAdded }: { onAdded?: () => void }) {
  const { insertField, insertPage } = useBuilderContext()
  const [query, setQuery] = useState("")
  const [recent] = useState(readRecent)
  const q = query.trim().toLowerCase()

  const add = (type: FieldType) => {
    insertField(type)
    onAdded?.()
  }
  const all = useMemo(() => Object.values(FIELD_REGISTRY), [])
  const matches = all.filter((m) => m.label.toLowerCase().includes(q) || m.type.includes(q))
  const showPage = !q || "next page break".includes(q)

  return (
    <div className="flex flex-col gap-2">
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search input types" aria-label="Search input types" />
      </InputGroup>

      {q ? (
        <ul>
          {matches.map((m) => (
            <PaletteItem key={m.type} meta={m} onAdd={add} />
          ))}
          {matches.length === 0 && !showPage && <li className="px-2.5 py-6 text-center text-sm text-muted-foreground">No input types match “{query}”.</li>}
        </ul>
      ) : (
        <>
          {recent.length > 0 && (
            <Group title="Recent">
              {recent.map((type) => (
                <PaletteItem key={type} meta={FIELD_REGISTRY[type]} onAdd={add} />
              ))}
            </Group>
          )}
          {FIELD_GROUPS.map((group) => (
            <Group key={group} title={group}>
              {group === "Layout" && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      insertPage()
                      onAdded?.()
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <SeparatorHorizontalIcon className="size-4 text-muted-foreground" />
                    Next Page
                  </button>
                </li>
              )}
              {all
                .filter((m) => m.group === group)
                .map((m) => (
                  <PaletteItem key={m.type} meta={m} onAdd={add} />
                ))}
            </Group>
          ))}
        </>
      )}
    </div>
  )
}
