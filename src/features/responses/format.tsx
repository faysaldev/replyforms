"use client"

import { DownloadIcon, StarIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { answerText as plainText, money } from "@/features/logic/answer-text"
import { SCORE_IDS } from "@/features/logic/engine"
import { pipe } from "@/features/logic/piping"
import { SIGNATURE_FONT, SignatureImage } from "@/features/renderer/controls/signature"
import { errorMessage } from "@/lib/api/errors"
import { openFile } from "./api"
import type { FileAnswer, ResponseColumn } from "./types"

/** The column that says which thank-you screen a response got. */
const ENDING_ID = "form_ending"

const isFiles = (v: unknown): v is FileAnswer[] => Array.isArray(v) && v.length > 0 && v.every((f) => typeof f === "object" && f !== null && "fileId" in f)
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const EMPTY = <span className="text-muted-foreground">—</span>
const signedAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" })

const MB = 1024 * 1024
export const fileSize = (b: number) => (b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`)

const labelOf = (column: ResponseColumn, id: unknown) => column.options.find((o) => o.id === id)?.label ?? "(removed option)"

/** The columns as one response reads them: its ending says what this respondent saw ("Thanks, Ann"). Copy of replyforms-server submissions.columns.ts. */
export function columnsFor(columns: ResponseColumn[], answers: Record<string, unknown>): ResponseColumn[] {
  const ending = answers[ENDING_ID]
  const template = columns.find((c) => c.fieldId === ENDING_ID)?.options.find((o) => o.id === ending)?.template
  if (!template) return columns
  const own = pipe(template, (id) => {
    if (id === "percent") return answers[SCORE_IDS.percent] === undefined ? "" : `${String(answers[SCORE_IDS.percent])}%`
    const fieldId = id === "score" ? SCORE_IDS.score : id
    const column = columns.find((c) => c.fieldId === fieldId)
    if (!column) return ""
    return column.sensitive ? `[${column.label}]` : answerText(column, answers[fieldId])
  }).trim()
  if (!own) return columns
  return columns.map((c) => (c.fieldId === ENDING_ID ? { ...c, options: c.options.map((o) => (o.id === ending ? { ...o, label: own } : o)) } : c))
}

/** Plain-text answer (table cells, search highlights, print). Option ids become labels. */
export function answerText(column: ResponseColumn, value: unknown): string {
  if (value === undefined || value === null || value === "") return ""
  const isChoice = column.type === "single_choice" || column.type === "dropdown"
  if (isChoice && !Array.isArray(value)) return labelOf(column, value)
  if (column.type === "ranking" && Array.isArray(value)) return value.map((id, i) => `${i + 1}. ${labelOf(column, id)}`).join(", ")
  if (column.options.length > 0 && Array.isArray(value)) return value.map((id) => labelOf(column, id)).join(", ")
  if (column.type === "rating") return `${value} / ${column.range?.max ?? 5}`
  if (column.type === "currency" && typeof value === "number" && column.currency) return money(value, column.currency)
  return plainText(column, value, ", ")
}

/** Rich answer for the response drawer: stars, file buttons, signatures, small tables. */
export function AnswerValue({ column, value }: { column: ResponseColumn; value: unknown }) {
  if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) return EMPTY

  if (isFiles(value)) {
    return (
      <ul className="flex flex-col gap-1.5">
        {value.map((f) => (
          <li key={f.fileId}>
            <Button variant="outline" size="sm" className="max-w-full" onClick={() => openFile(f.fileId).catch((e) => toast.error(errorMessage(e)))}>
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
      <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} of ${max}`}>
        {Array.from({ length: max }, (_, i) => (
          <StarIcon key={i} className={i < value ? "size-4 fill-amber-400 text-amber-400" : "size-4 text-muted-foreground/30"} aria-hidden />
        ))}
      </span>
    )
  }

  if (column.type === "ranking" && Array.isArray(value)) {
    return (
      <ol className="list-inside list-decimal">
        {value.map((id) => (
          <li key={String(id)}>{labelOf(column, id)}</li>
        ))}
      </ol>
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

  if (isRecord(value)) {
    if (column.type === "signature") return <SignatureAnswer value={value} />
    if (column.type === "matrix" || column.type === "product_list") return <AnswerTable column={column} value={value} />
  }

  return <span className="break-words whitespace-pre-line">{answerText(column, value)}</span>
}

function SignatureAnswer({ value }: { value: Record<string, unknown> }) {
  const strokes = value.kind === "drawn" && Array.isArray(value.strokes) ? (value.strokes as number[][]) : null
  return (
    <figure className="flex flex-col gap-1.5">
      <div className="w-full max-w-xs rounded-lg border bg-white p-2 text-black">
        {strokes ? (
          <SignatureImage strokes={strokes} label="Drawn signature" className="w-full" />
        ) : (
          <span className="block px-2 py-3 text-2xl break-words" style={{ fontFamily: SIGNATURE_FONT }}>
            {String(value.name ?? "")}
          </span>
        )}
      </div>
      <figcaption className="text-xs text-muted-foreground">
        {strokes ? "Drawn" : "Typed"}
        {typeof value.signedAt === "string" && ` · ${signedAt.format(new Date(value.signedAt))}`}
        {typeof value.device === "string" && value.device && <span className="block break-all">{value.device}</span>}
      </figcaption>
    </figure>
  )
}

/** Grid answers row by row; ordered products with amounts and a total. */
function AnswerTable({ column, value }: { column: ResponseColumn; value: Record<string, unknown> }) {
  const currency = column.currency ?? undefined
  const products = column.type === "product_list"
  const price = (id: string) => column.options.find((o) => o.id === id)?.value ?? 0
  const rows = products
    ? Object.entries(value).map(([id, n]) => ({ id, label: `${Number(n)} × ${labelOf(column, id)}`, text: money(Number(n) * price(id), currency) }))
    : column.rows
        .filter((r) => value[r.id] !== undefined)
        .map((r) => ({
          id: r.id,
          label: r.label,
          text: [value[r.id]]
            .flat()
            .map((id) => labelOf(column, id))
            .join(", "),
        }))
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b last:border-0">
            <th scope="row" className="py-1.5 pr-4 text-left font-normal text-muted-foreground">
              {r.label}
            </th>
            <td className={products ? "py-1.5 text-right tabular-nums" : "py-1.5"}>{r.text}</td>
          </tr>
        ))}
      </tbody>
      {products && (
        <tfoot>
          <tr className="border-t font-medium">
            <th scope="row" className="py-1.5 text-left font-medium">
              Total
            </th>
            <td className="py-1.5 text-right tabular-nums">
              {money(
                Object.entries(value).reduce((sum, [id, n]) => sum + Number(n) * price(id), 0),
                currency,
              )}
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  )
}

export const formatDuration = (ms: number | null) => {
  if (ms === null) return "—"
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}
