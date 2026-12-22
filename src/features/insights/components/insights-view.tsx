"use client"

import { usePathname, useRouter, useSearchParams, useParams } from "next/navigation"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FormPageHeader } from "@/features/forms/components/form-page-header"
import { formatDuration } from "@/features/responses/format"
import { errorMessage } from "@/lib/api/errors"
import { timeZone, useFunnel, useOverview, useQuestions, type Overview, type Range } from "../api"
import { AudienceCards } from "./audience-cards"
import { QuestionCard } from "./question-card"

const RANGES: { value: Range; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "365d", label: "1 year" },
  { value: "all", label: "All time" },
]

const dailyConfig = {
  views: { label: "Views", color: "var(--chart-2)" },
  completions: { label: "Responses", color: "var(--chart-1)" },
} satisfies ChartConfig

const percent = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`)
const shortDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" })

/** A point for a day with nothing on the days around it: a line alone would hardly show it, least of all at the edge. */
function loneDay(key: "views" | "completions", daily: Overview["daily"]) {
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
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export function InsightsView() {
  const { formId } = useParams<{ formId: string }>()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const range = (RANGES.find((r) => r.value === params.get("range"))?.value ?? "30d") as Range

  const overview = useOverview(formId, range)
  const funnel = useFunnel(formId, range)
  const questions = useQuestions(formId, range)
  const t = overview.data?.totals

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <FormPageHeader formId={formId} />

      <Tabs value={range} onValueChange={(v) => router.replace(v === "30d" ? pathname : `${pathname}?range=${v}`, { scroll: false })}>
        <TabsList>
          {RANGES.map((r) => (
            <TabsTrigger key={r.value} value={r.value}>
              {r.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Views and responses</CardTitle>
            <CardDescription>Per day, {timeZone.replaceAll("_", " ")} time</CardDescription>
          </CardHeader>
          <CardContent>
            {overview.data ? (
              <ChartContainer config={dailyConfig} className="h-64 w-full">
                <AreaChart data={overview.data.daily} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={shortDay} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(d) => shortDay(String(d))} />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Area dataKey="views" type="monotone" stroke="var(--color-views)" fill="var(--color-views)" fillOpacity={0.15} strokeWidth={2} dot={loneDay("views", overview.data.daily)} />
                  <Area dataKey="completions" type="monotone" stroke="var(--color-completions)" fill="var(--color-completions)" fillOpacity={0.25} strokeWidth={2} dot={loneDay("completions", overview.data.daily)} />
                </AreaChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-64" />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Drop-off</CardTitle>
            <CardDescription>How far people got after starting. Submitting counts as reaching every question, also those left empty or skipped by logic.</CardDescription>
          </CardHeader>
          <CardContent>
            {!funnel.data ? (
              <Skeleton className="h-64" />
            ) : funnel.data.started === 0 ? (
              <p className="text-sm text-muted-foreground">No one has started the form in this period.</p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {funnel.data.steps.map((step, i) => {
                  const share = step.reached / funnel.data.started
                  const prev = i === 0 ? funnel.data.started : funnel.data.steps[i - 1]!.reached
                  const lost = prev - step.reached
                  const total = questions.data?.responses ?? 0
                  // Sampled summaries only know the most recent responses.
                  const answered = questions.data?.sampled ? undefined : questions.data?.questions.find((q) => q.fieldId === step.fieldId)?.answered
                  const empty = answered === undefined ? 0 : total - answered
                  return (
                    <li key={step.fieldId} className="flex flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate">
                          <span className="mr-1.5 text-muted-foreground tabular-nums">{i + 1}.</span>
                          {step.label}
                        </span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          {Math.round(share * 100)}%{lost > 0 && <span className="ml-1.5 text-destructive">−{lost}</span>}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${share * 100}%` }} />
                      </div>
                      {empty > 0 && (
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Left empty in {empty.toLocaleString()} of {total.toLocaleString()} responses
                        </p>
                      )}
                    </li>
                  )
                })}
                <li className="pt-1 text-xs text-muted-foreground">
                  {funnel.data.completed.toLocaleString()} of {funnel.data.started.toLocaleString()} who started submitted.
                </li>
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <AudienceCards formId={formId} range={range} />

      <section aria-labelledby="per-question" className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 id="per-question" className="text-base font-semibold">
            Questions
          </h2>
          {questions.data?.sampled && <p className="text-xs text-muted-foreground">Based on the most recent 20,000 responses</p>}
        </div>
        {!questions.data ? (
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-56 rounded-xl" />
            ))}
          </div>
        ) : questions.data.questions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Publish the form to see per-question results.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {questions.data.questions.map((q) => (
              <QuestionCard key={q.fieldId} q={q} responses={questions.data.responses} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
