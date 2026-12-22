"use client"

import type { Table } from "@tanstack/react-table"
import { TagChip } from "@/components/app/tag-input"
import { UserAvatar } from "@/components/app/user-avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { formatRelative } from "@/lib/format"
import { sourceLabel, type ResponseColumn, type Submission } from "../types"
import { personName } from "./assignee"
import { cardText } from "./response-board"
import { StageLabel } from "./stage"

/** The table for a phone: who it is and the first answers, without scrolling sideways. */
export function ResponseList({ table, columns, selectable, onOpen }: { table: Table<Submission>; columns: ResponseColumn[]; selectable: boolean; onOpen: (id: string) => void }) {
  return (
    <ul className="divide-y rounded-xl border bg-card" aria-label="Responses">
      {table.getRowModel().rows.map((row) => {
        const s = row.original
        const { title, lines } = cardText(columns, s)
        return (
          <li key={s.id} className="flex items-start gap-3 pl-4">
            {selectable && <Checkbox className="mt-3.5" aria-label={`Select ${title}`} checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(v === true)} />}
            <button type="button" className="flex min-w-0 flex-1 flex-col gap-1 py-3 pr-4 text-left text-sm outline-none focus-visible:bg-muted" onClick={() => onOpen(s.id)}>
              <span className="flex w-full items-center gap-3">
                <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
                <StageLabel stage={s.stage} className="shrink-0 text-xs" />
              </span>
              {lines.map((l) => (
                <span key={l.id} className="w-full truncate text-muted-foreground">
                  {l.label}: {l.text}
                </span>
              ))}
              {s.tags.length > 0 && (
                <span className="flex flex-wrap gap-1">
                  {s.tags.map((t) => (
                    <TagChip key={t} tag={t} />
                  ))}
                </span>
              )}
              <span className="flex w-full items-center gap-2 text-xs text-muted-foreground">
                <span className="min-w-0 truncate">
                  {formatRelative(s.createdAt)}
                  {s.meta.source && ` · ${sourceLabel(s.meta.source)}`}
                </span>
                {s.assignee && (
                  <span className="ml-auto" title={`Assigned to ${personName(s.assignee)}`}>
                    <UserAvatar user={s.assignee} className="size-5 rounded-full text-[10px]" />
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
