"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Progress } from "@/components/ui/progress"
import { FIELD_REGISTRY } from "@/features/builder/fields/registry"
import { money } from "@/features/logic/answer-text"
import { formatRelative } from "@/lib/format"
import type { QuestionSummary } from "../api"
import { LatestFiles } from "./latest-files"

const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0)
const num = (n: number | null, digits = 1) => (n === null ? "—" : Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: digits }))
const countConfig = { count: { label: "Responses", color: "var(--chart-1)" } } satisfies ChartConfig

/** Horizontal bars in plain HTML: readable labels of any length, accessible as a list. */
function BarList({ items, total }: { items: { key: string; label: string; count: number }[]; total: number }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{item.label}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {item.count.toLocaleString()} · {pct(item.count, total)}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-[var(--chart-1)] transition-[width]" style={{ width: `${pct(item.count, total)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  )
}

function Body({ q, formId }: { q: QuestionSummary; formId: string }) {
  switch (q.kind) {
    case "choice":
      return (
        <BarList
          items={q.options
            .slice()
            .sort((a, b) => b.count - a.count)
            .map((o) => ({ key: o.id, label: o.label, count: o.count }))}
          total={q.multiple ? q.answered : q.options.reduce((a, o) => a + o.count, 0)}
        />
      )
    case "values":
      return q.top.length ? <BarList items={q.top.map((t) => ({ key: t.value, label: t.value, count: t.count }))} total={q.answered} /> : <Empty />
    case "scale":
      return (
        <div className="flex flex-col gap-3">
          <div className="flex gap-8">
            {q.nps !== null && <Stat label="NPS (−100 to 100)" value={num(q.nps, 0)} />}
            <Stat label="Average" value={q.average === null ? "—" : `${num(q.average)} / ${q.max}`} />
          </div>
          <ChartContainer config={countConfig} className="h-40 w-full">
            <BarChart data={q.distribution} margin={{ left: -24, right: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="value" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={4} />
            </BarChart>
          </ChartContainer>
        </div>
      )
    case "ranking":
      return (
        <ol className="flex flex-col divide-y text-sm">
          {q.options
            .slice()
            .sort((a, b) => (a.average ?? Infinity) - (b.average ?? Infinity))
            .map((o) => (
              <li key={o.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
                <span className="truncate">{o.label}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">average place {num(o.average)}</span>
              </li>
            ))}
        </ol>
      )
    case "matrix":
      return <MatrixTable q={q} />
    case "products":
      return (
        <div className="flex flex-col gap-3">
          <Stat label="Ordered in total" value={money(q.total, q.currency)} />
          <ul className="flex flex-col divide-y text-sm">
            {q.products.map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="truncate">{p.label}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {p.quantity.toLocaleString()} sold · {money(p.amount, q.currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )
    case "number":
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Average" value={num(q.average)} />
            <Stat label="Median" value={num(q.median)} />
            <Stat label="Min" value={num(q.min)} />
            <Stat label="Max" value={num(q.max)} />
          </div>
          {q.buckets.length > 1 && (
            <ChartContainer config={countConfig} className="h-36 w-full">
              <BarChart data={q.buckets.map((b) => ({ range: b.from === b.to ? num(b.from) : `${num(b.from, 1)}–${num(b.to, 1)}`, count: b.count }))} margin={{ left: -24, right: 4 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="range" tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
                <Bar dataKey="count" fill="var(--color-count)" radius={4} />
              </BarChart>
            </ChartContainer>
          )}
        </div>
      )
    case "consent":
      return (
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-semibold tabular-nums">{pct(q.yes, q.answered)}%</p>
          <Progress value={pct(q.yes, q.answered)} aria-label="Agreed" />
          <p className="text-sm text-muted-foreground">
            {q.yes.toLocaleString()} of {q.answered.toLocaleString()} agreed
          </p>
        </div>
      )
    case "signature":
      return <Stat label="Signed" value={q.answered.toLocaleString()} />
    case "files":
      return (
        <div className="flex flex-col gap-3">
          <Stat label="Files uploaded" value={q.files.toLocaleString()} />
          <LatestFiles files={q.latest} formId={formId} />
        </div>
      )
    case "text":
      if (q.sensitive) return <p className="text-sm text-muted-foreground">Sensitive answers aren&apos;t shown here. Open individual responses to read them.</p>
      return q.latest.length ? (
        <ul className="flex flex-col divide-y text-sm">
          {q.latest.map((l, i) => (
            <li key={i} className="flex items-start justify-between gap-3 py-2 first:pt-0">
              <span className="line-clamp-3 break-words">{l.value}</span>
              <span className="shrink-0 text-muted-foreground">{formatRelative(l.at)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty />
      )
  }
}

/** Counts per cell; the darker the cell, the larger its share of the row. */
function MatrixTable({ q }: { q: Extract<QuestionSummary, { kind: "matrix" }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <td />
            {q.columns.map((c) => (
              <th key={c.id} scope="col" className="px-2 py-1.5 text-center font-medium text-muted-foreground">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {q.rows.map((r) => {
            const total = r.counts.reduce((a, n) => a + n, 0)
            return (
              <tr key={r.id}>
                <th scope="row" className="max-w-40 py-1 pr-3 text-left font-normal break-words">
                  {r.label}
                </th>
                {r.counts.map((n, i) => (
                  <td key={q.columns[i]!.id} className="p-0.5 text-center tabular-nums">
                    <span className="block rounded-md px-2 py-1.5" style={{ background: `color-mix(in oklab, var(--chart-1) ${Math.round(pct(n, total) * 0.4)}%, transparent)` }}>
                      {n.toLocaleString()}
                    </span>
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Empty() {
  return <p className="text-sm text-muted-foreground">No answers yet.</p>
}

export function QuestionCard({ formId, q, responses }: { formId: string; q: QuestionSummary; responses: number }) {
  const Icon = FIELD_REGISTRY[q.type].icon
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle className="flex items-start gap-2 leading-snug">
          <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="flex-1">{q.label}</span>
          {q.archived && <Badge variant="outline">removed</Badge>}
        </CardTitle>
        <CardDescription>
          {q.answered.toLocaleString()} of {responses.toLocaleString()} answered
        </CardDescription>
      </CardHeader>
      <CardContent>{q.answered === 0 && q.kind !== "text" ? <Empty /> : <Body q={q} formId={formId} />}</CardContent>
    </Card>
  )
}
