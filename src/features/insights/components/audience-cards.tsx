"use client"

import type { ReactNode } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDuration } from "@/features/responses/format"
import { errorMessage } from "@/lib/api/errors"
import { useAudience, type Range } from "../api"

const DEVICES = { mobile: "Phone", tablet: "Tablet", desktop: "Computer" } as const

interface Bar {
  id: string
  label: string
  /** Length of the bar. */
  value: number
  text: string
}

function Bars({ bars }: { bars: Bar[] }) {
  const longest = Math.max(1, ...bars.map((b) => b.value))
  return (
    <ul className="flex flex-col gap-2.5">
      {bars.map((b) => (
        <li key={b.id} className="flex flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate" title={b.label}>
              {b.label}
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">{b.text}</span>
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span className="block h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${(b.value / longest) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function Panel({ title, description, empty, children }: { title: string; description: string; empty: string | null; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{empty ? <p className="text-sm text-muted-foreground">{empty}</p> : children}</CardContent>
    </Card>
  )
}

const people = ({ starts, completions }: { starts: number; completions: number }) => `${starts.toLocaleString("en")} · ${Math.round((completions / Math.max(1, starts)) * 100)}%`
const NOBODY = "No one has started the form in this period."

/** Where people come from, what they use, and which page takes the longest. */
export function AudienceCards({ formId, range }: { formId: string; range: Range }) {
  const audience = useAudience(formId, range)
  if (audience.isError) return <p className="text-sm text-destructive">{errorMessage(audience.error)}</p>
  if (!audience.data) {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    )
  }
  const { sources, devices, pages } = audience.data
  const timed = pages.filter((p) => p.medianMs !== null)
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel title="Where people come from" description="The link's utm_source or the website. People who started, and how many finished" empty={sources.length ? null : NOBODY}>
        <Bars bars={sources.map((s) => ({ id: s.source ?? "", label: s.source ?? "Direct or unknown", value: s.starts, text: people(s) }))} />
      </Panel>
      <Panel title="Devices" description="People who started, and how many finished" empty={devices.length ? null : NOBODY}>
        <Bars bars={devices.map((d) => ({ id: d.device ?? "", label: d.device ? DEVICES[d.device] : "Unknown", value: d.starts, text: people(d) }))} />
      </Panel>
      <Panel title="Time per page" description="Half of the people were faster, half slower" empty={timed.length ? null : "Shows once people have moved past a page."}>
        <Bars bars={timed.map((p) => ({ id: p.pageId, label: p.title, value: p.medianMs!, text: formatDuration(p.medianMs) }))} />
      </Panel>
    </div>
  )
}
