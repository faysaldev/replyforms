"use client"

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDuration } from "@/features/responses/format"
import { errorMessage } from "@/lib/api/errors"
import { timeZone, useOverview, type Overview as Data, type Range } from "../api"

const dailyConfig = {
  views: { label: "Views", color: "var(--chart-2)" },
  completions: { label: "Responses", color: "var(--chart-1)" },
} satisfies ChartConfig

const percent = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`)
const shortDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" })

/** A point for a day with nothing on the days around it: a line alone would hardly show it, least of all at the edge. */
function loneDay(key: "views" | "completions", daily: Data["daily"]) {
  return function Dot({ cx, cy, index = 0 }: { cx?: number; cy?: number; index?: number }) {
    const at = (i: number) => daily[i]?.[key] ?? 0
    if (cx === undefined || cy === undefined || at(index) === 0 || at(index - 1) > 0 || at(index + 1) > 0) return <g key={index} />
    return <circle key={index} cx={cx} cy={cy} r={4} fill={`var(--color-${key})`} />
  }
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-4">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

/** The key numbers and how they went day by day. */
export function Overview({ formId, range }: { formId: string; range: Range }) {
  const overview = useOverview(formId, range)
  const t = overview.data?.totals
  return (
    <div className="flex flex-col gap-4">
      {overview.isError && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage(overview.error)}</AlertDescription>
        </Alert>
      )}

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {t ? (
          <>
            <Kpi label="Views" value={t.views.toLocaleString()} hint="Times the form was opened. Refreshing doesn't count again." />
            <Kpi
              label="Starts"
              value={t.starts.toLocaleString()}
              hint={t.startRate === null ? "Answered at least one question" : `${percent(t.startRate)} of views answered a question`}
            />
            <Kpi label="Responses" value={t.completions.toLocaleString()} hint="Complete responses, without spam" />
            <Kpi
              label="Completion rate"
              value={percent(t.completionRate)}
              hint={t.starts === 0 ? "No one has started yet" : `${t.finished.toLocaleString()} of ${t.starts.toLocaleString()} starts were submitted`}
            />
            <Kpi label="Time to complete" value={formatDuration(t.medianDurationMs)} hint={`median · avg ${formatDuration(t.avgDurationMs)}`} />
          </>
        ) : (
          Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Views and responses</CardTitle>
          <CardDescription>Per day, {timeZone.replaceAll("_", " ")} time</CardDescription>
        </CardHeader>
        <CardContent>
          {overview.data ? (
            <ChartContainer config={dailyConfig} className="h-72 w-full">
              <AreaChart data={overview.data.daily} margin={{ left: -20, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={shortDay} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent labelFormatter={(d) => shortDay(String(d))} />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Area
                  dataKey="views"
                  type="monotone"
                  stroke="var(--color-views)"
                  fill="var(--color-views)"
                  fillOpacity={0.15}
                  strokeWidth={2}
                  dot={loneDay("views", overview.data.daily)}
                />
                <Area
                  dataKey="completions"
                  type="monotone"
                  stroke="var(--color-completions)"
                  fill="var(--color-completions)"
                  fillOpacity={0.25}
                  strokeWidth={2}
                  dot={loneDay("completions", overview.data.daily)}
                />
              </AreaChart>
            </ChartContainer>
          ) : (
            <Skeleton className="h-72" />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
