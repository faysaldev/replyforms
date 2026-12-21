"use client"

import { DownloadIcon, StarIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/lib/api/errors"
import { openFile } from "./api"
import type { FileAnswer, ResponseColumn } from "./types"

const isFiles = (v: unknown): v is FileAnswer[] => Array.isArray(v) && v.every((f) => typeof f === "object" && f !== null && "fileId" in f)
const EMPTY = <span className="text-muted-foreground">—</span>

const MB = 1024 * 1024
export const fileSize = (b: number) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`)

/** Plain-text answer (table cells, search highlights, print). Option ids become labels. */
export function answerText(column: ResponseColumn, value: unknown): string {
  if (value === undefined || value === null || value === "") return ""
  const label = (id: unknown) => column.options.find((o) => o.id === id)?.label ?? "(removed option)"
  if (isFiles(value)) return value.map((f) => f.name).join(", ")
  if (Array.isArray(value)) return value.map(label).join(", ")
  if (column.type === "single_choice" || column.type === "dropdown") return label(value)
  if (column.type === "consent") return value === true ? "Yes" : "No"
  if (column.type === "rating") return `${value} / ${column.range?.max ?? 5}`
  return String(value)
}

/** Rich answer for the response drawer: stars, file buttons, preserved line breaks. */
export function AnswerValue({ column, value }: { column: ResponseColumn; value: unknown }) {
  if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) return EMPTY

  if (isFiles(value)) {
    return (
      <ul className="flex flex-col gap-1.5">
        {value.map((f) => (
          <li key={f.fileId}>
            <Button
              variant="outline"
              size="sm"
              className="max-w-full"
              onClick={() => openFile(f.fileId).catch((e) => toast.error(errorMessage(e)))}
            >
              <DownloadIcon data-icon="inline-start" />
              <span className="truncate">{f.name}</span>
              <span className="text-muted-foreground">{fileSize(f.size)}</span>
            </Button>
          </li>
        ))}
      </ul>
    )
  }

  if (column.type === "rating" && typeof value === "number") {
    const max = column.range?.max ?? 5
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${value} of ${max}`}>
        {Array.from({ length: max }, (_, i) => (
          <StarIcon key={i} className={i < value ? "size-4 fill-amber-400 text-amber-400" : "size-4 text-muted-foreground/30"} aria-hidden />
        ))}
      </span>
    )
  }

  if (Array.isArray(value)) {
    return (
      <ul className="flex flex-wrap gap-1.5">
        {value.map((v) => (
          <li key={String(v)} className="rounded-md bg-muted px-2 py-0.5 text-sm">
            {answerText(column, [v])}
          </li>
        ))}
      </ul>
    )
  }

  return <span className="break-words whitespace-pre-line">{answerText(column, value)}</span>
}

export const formatDuration = (ms: number | null) => {
  if (ms === null) return "—"
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}
