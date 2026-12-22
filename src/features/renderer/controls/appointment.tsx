"use client"

import { useQuery } from "@tanstack/react-query"
import { CalendarCheckIcon, CalendarClockIcon, ChevronLeftIcon, ChevronRightIcon, MapPinIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type Ref } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { AppointmentConfig } from "@/features/forms/types"
import { fill, useI18n } from "@/features/i18n/context"
import { isCalendlyUrl } from "@/features/logic/appointment"
import { queryKeys } from "@/lib/query-keys"
import { cn } from "@/lib/utils"
import { useSlotSource, type SlotSource } from "../slots-context"
import type { ControlProps } from "./types"

/** Days asked for at a time. */
const WINDOW_DAYS = 30
const DAY_MS = 86_400_000
const CALENDLY = "https://calendly.com"

const dayIn = (timeZone: string, at: number) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at)
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null

/** Drawn in the builder, on paper and where no times can be loaded. */
function Placeholder({ config }: { config: AppointmentConfig | undefined }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
      <CalendarClockIcon className="size-5 shrink-0" />
      {config?.provider === "calendly" ? "Your Calendly page shows here." : `People pick a free time here${config ? ` (${config.durationMin} minutes)` : ""}.`}
    </div>
  )
}

export function AppointmentControl(props: ControlProps) {
  const { field, disabled } = props
  const source = useSlotSource()
  const config = field.appointment
  if (disabled || !source || !config) return <Placeholder config={config} />
  // Booking in the preview would make a real appointment.
  if (config.provider === "calendly")
    return source.scope.startsWith("preview:") || !isCalendlyUrl(config.calendlyUrl) ? <Placeholder config={config} /> : <CalendlyPicker {...props} url={config.calendlyUrl!} />
  return <SlotPicker {...props} config={config} source={source} />
}

function SlotPicker({ field, id, value, onChange, onBlur, invalid, controlRef, config, source }: ControlProps & { config: AppointmentConfig; source: SlotSource }) {
  const { m, language } = useI18n()
  const [page, setPage] = useState(0)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const chosen = isObject(value) && typeof value.start === "string" ? value.start : null

  const [today] = useState(() => dayIn(config.timezone, Date.now()))
  const from = addDays(today, page * WINDOW_DAYS)
  const to = addDays(from, WINDOW_DAYS - 1)
  const hasLater = (page + 1) * WINDOW_DAYS <= config.maxDaysAhead
  const query = useQuery({ queryKey: queryKeys.slots(source.scope, field.id, config, from), queryFn: () => source.load(field, from, to), staleTime: 30_000, retry: 1 })

  // The form was sent back because someone else took the time: show what is left.
  const { refetch } = query
  useEffect(() => {
    if (invalid && chosen) void refetch()
  }, [invalid, chosen, refetch])

  /** Everyone sees times in their own time zone. */
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const format = useMemo(() => {
    const make = (options: Intl.DateTimeFormatOptions) => {
      const f = new Intl.DateTimeFormat(language, { timeZone: zone, ...options })
      return (iso: string) => f.format(new Date(iso))
    }
    return {
      weekday: make({ weekday: "short" }),
      day: make({ day: "numeric" }),
      month: make({ month: "short" }),
      time: make({ hour: "2-digit", minute: "2-digit" }),
      date: make({ dateStyle: "full" }),
      full: make({ dateStyle: "full", timeStyle: "short" }),
    }
  }, [language, zone])

  const days = useMemo(() => {
    const byDay = new Map<string, string[]>()
    for (const slot of query.data?.slots ?? []) {
      const day = dayIn(zone, Date.parse(slot))
      byDay.set(day, [...(byDay.get(day) ?? []), slot])
    }
    return [...byDay]
  }, [query.data, zone])
  const chosenDay = chosen ? dayIn(zone, Date.parse(chosen)) : null
  const [, slots] = days.find(([d]) => d === openDay) ?? days.find(([d]) => d === chosenDay) ?? days[0] ?? [null, []]
  const shownDay = slots[0] ? dayIn(zone, Date.parse(slots[0])) : null

  const go = (by: -1 | 1) => {
    setPage(page + by)
    setOpenDay(null)
  }

  return (
    <div
      id={id}
      ref={controlRef as Ref<HTMLDivElement>}
      tabIndex={-1}
      role="group"
      aria-labelledby={`${id}-label`}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onBlur?.()}
      className={cn("flex flex-col gap-4 rounded-lg border p-3 outline-none sm:p-4", invalid && "border-destructive")}
    >
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClockIcon className="size-4" aria-hidden /> {fill(m.minutes, { n: config.durationMin })}
        </span>
        {config.location && (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MapPinIcon className="size-4 shrink-0" aria-hidden /> <bdi className="break-words">{config.location}</bdi>
          </span>
        )}
      </p>

      {query.isPending ? (
        <p role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Spinner /> {m.loadingTimes}
        </p>
      ) : query.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 py-4 text-sm">
          {m.slotsFailed}
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            {m.tryAgain}
          </Button>
        </div>
      ) : days.length === 0 ? (
        <p role="status" className="py-4 text-sm text-muted-foreground">
          {m.noTimes}
        </p>
      ) : (
        <>
          <div role="group" aria-label={m.bookDay} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            {days.map(([day, [first]]) => (
              <button
                key={day}
                type="button"
                aria-pressed={day === shownDay}
                aria-label={format.date(first!)}
                onClick={() => setOpenDay(day)}
                className={cn(
                  "flex w-14 shrink-0 flex-col items-center rounded-lg border py-1.5 text-xs transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  day === shownDay && "border-primary bg-primary/5",
                )}
              >
                {format.weekday(first!)}
                <span className="text-lg leading-6 font-semibold">{format.day(first!)}</span>
                {format.month(first!)}
              </button>
            ))}
          </div>
          <div role="group" aria-label={m.bookTime} className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 overflow-y-auto p-0.5">
            {slots.map((slot) => (
              <button
                key={slot}
                type="button"
                aria-pressed={slot === chosen}
                onClick={() => onChange?.({ start: slot, timezone: query.data.timezone })}
                className={cn(
                  "rounded-lg border px-2 py-2 text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  slot === chosen ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {format.time(slot)}
              </button>
            ))}
          </div>
        </>
      )}

      {(page > 0 || hasLater) && (
        <div className="flex justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={page === 0} onClick={() => go(-1)}>
            <ChevronLeftIcon data-icon="inline-start" className="rtl:rotate-180" /> {m.earlierDays}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={!hasLater} onClick={() => go(1)}>
            {m.laterDays} <ChevronRightIcon data-icon="inline-end" className="rtl:rotate-180" />
          </Button>
        </div>
      )}
      <div className="text-sm" aria-live="polite">
        {chosen && !invalid && <p className="font-medium">{fill(m.chosenTime, { when: format.full(chosen) })}</p>}
        {query.data && <p className="text-xs text-muted-foreground">{fill(m.timesIn, { zone: zone.replaceAll("_", " ") })}</p>}
      </div>
    </div>
  )
}

/** Calendly's own page in a frame. It tells us when something was booked; we keep its reference. */
function CalendlyPicker({ field, id, value, onChange, controlRef, url }: ControlProps & { url: string }) {
  const { m } = useI18n()
  const frame = useRef<HTMLIFrameElement>(null)
  const booked = isObject(value) && Boolean(value.calendly)
  const report = useRef(onChange)
  useEffect(() => {
    report.current = onChange
  }, [onChange])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== CALENDLY || e.source !== frame.current?.contentWindow || !isObject(e.data) || e.data.event !== "calendly.event_scheduled") return
      const { payload } = e.data
      const event = isObject(payload) && isObject(payload.event) ? payload.event.uri : null
      if (typeof event === "string") report.current?.({ calendly: event })
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  const [src] = useState(() => {
    const page = new URL(url)
    page.searchParams.set("embed_domain", window.location.hostname)
    page.searchParams.set("embed_type", "Inline")
    return page.href
  })
  return booked ? (
    <p id={id} role="status" className="flex items-center gap-2 rounded-lg border px-3 py-4 text-sm font-medium">
      <CalendarCheckIcon className="size-5 text-emerald-600" aria-hidden /> {m.appointmentBooked}
    </p>
  ) : (
    <div id={id} ref={controlRef as Ref<HTMLDivElement>} tabIndex={-1} className="overflow-hidden rounded-lg border outline-none">
      <iframe ref={frame} src={src} title={field.label} className="h-[42rem] w-full" />
    </div>
  )
}
