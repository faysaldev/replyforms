"use client"

import { useParams } from "next/navigation"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FormPageHeader } from "@/features/forms/components/form-page-header"
import { useUrlParams } from "@/hooks/use-url-params"
import type { Range } from "../api"
import { AudienceCards } from "./audience-cards"
import { DropOff } from "./drop-off"
import { Overview } from "./overview"
import { Questions } from "./questions"

const RANGES: { value: Range; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last year" },
  { value: "all", label: "All time" },
]

/** One subject at a time; only the open one loads its numbers. */
const SECTIONS = [
  { id: "overview", label: "Overview", Section: Overview },
  { id: "drop-off", label: "Drop-off", Section: DropOff },
  { id: "audience", label: "Audience", Section: AudienceCards },
  { id: "questions", label: "Questions", Section: Questions },
] as const

export function InsightsView() {
  const { formId } = useParams<{ formId: string }>()
  const { params, setParams } = useUrlParams()
  const range = RANGES.find((r) => r.value === params.get("range"))?.value ?? "30d"
  const section = SECTIONS.find((s) => s.id === params.get("section"))?.id ?? "overview"

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <FormPageHeader formId={formId} />
      <Tabs value={section} onValueChange={(v) => setParams({ section: v === "overview" ? null : v })} className="gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Insights" className="max-sm:w-full">
            {SECTIONS.map((s) => (
              <TabsTrigger key={s.id} value={s.id} className="sm:px-3">
                {s.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <Select value={range} onValueChange={(v) => setParams({ range: v === "30d" ? null : v })}>
            <SelectTrigger aria-label="Period" className="max-sm:w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {SECTIONS.map(({ id, Section }) => (
          <TabsContent key={id} value={id}>
            <Section formId={formId} range={range} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
