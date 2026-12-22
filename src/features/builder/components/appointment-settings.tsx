"use client"

import { PlusIcon, XIcon } from "lucide-react"
import { useId, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import type { AppointmentConfig } from "@/features/forms/types"
import { appointmentIssue, isTimezone } from "@/features/logic/appointment"
import { formatDate } from "@/lib/format"

/** Monday first; 0 = Sunday, as the server counts. */
const DAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const
const PROVIDERS = { own: "Your own time slots", calendly: "Calendly" } as const
const MAX_DAYS_OFF = 200

type Change = (config: AppointmentConfig, key: string) => void

function Row({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A whole number within limits. While typing, anything goes; leaving the box puts it right. */
function NumberRow({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const id = useId()
  const [text, setText] = useState(String(value))
  const read = (raw: string) => (raw.trim() === "" || !Number.isFinite(Number(raw)) ? null : Math.min(max, Math.max(min, Math.round(Number(raw)))))
  return (
    <Row label={label} htmlFor={id}>
      <Input
        id={id}
        type="number"
        className="h-8"
        min={min}
        max={max}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const n = read(e.target.value)
          if (n !== null) onChange(n)
        }}
        onBlur={() => setText(String(read(text) ?? value))}
      />
    </Row>
  )
}

function OpeningHours({ value, onChange, disabled }: { value: AppointmentConfig["weekly"]; onChange: (weekly: AppointmentConfig["weekly"]) => void; disabled?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {DAYS.map(([day, name]) => {
        const hours = value.flatMap((w, i) => (w.day === day ? [{ ...w, i }] : []))
        const set = (i: number, patch: { start?: string; end?: string }) => onChange(value.map((w, j) => (j === i ? { ...w, ...patch } : w)))
        const last = hours.at(-1)
        return (
          <li key={day} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-sm">
              <Switch
                aria-label={name}
                size="sm"
                disabled={disabled}
                checked={hours.length > 0}
                onCheckedChange={(on) => onChange(on ? [...value, { day, start: "09:00", end: "17:00" }] : value.filter((w) => w.day !== day))}
              />
              <span className="flex-1">{name}</span>
              {last && last.end < "23:00" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Add hours on ${name}`}
                  title="Add hours, for example after a break"
                  onClick={() => {
                    const start = `${String(Number(last.end.slice(0, 2)) + 1).padStart(2, "0")}:00`
                    onChange([...value, { day, start, end: start < "20:00" ? `${String(Number(start.slice(0, 2)) + 3).padStart(2, "0")}:00` : "23:59" }])
                  }}
                >
                  <PlusIcon />
                </Button>
              )}
            </div>
            {hours.map((h) => (
              <div key={h.i} className="flex items-center gap-1.5 pl-8">
                <Input
                  type="time"
                  aria-label={`${name} from`}
                  className="h-8 min-w-0 px-2 [&::-webkit-calendar-picker-indicator]:hidden"
                  value={h.start}
                  aria-invalid={h.start >= h.end || undefined}
                  onChange={(e) => e.target.value && set(h.i, { start: e.target.value })}
                />
                <span className="text-muted-foreground">–</span>
                <Input
                  type="time"
                  aria-label={`${name} until`}
                  className="h-8 min-w-0 px-2 [&::-webkit-calendar-picker-indicator]:hidden"
                  value={h.end}
                  aria-invalid={h.start >= h.end || undefined}
                  onChange={(e) => e.target.value && set(h.i, { end: e.target.value })}
                />
                {hours.length > 1 && (
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove these hours on ${name}`} onClick={() => onChange(value.filter((_, j) => j !== h.i))}>
                    <XIcon />
                  </Button>
                )}
              </div>
            ))}
          </li>
        )
      })}
    </ul>
  )
}

function DaysOff({ value, onChange, disabled }: { value: string[]; onChange: (days: string[]) => void; disabled?: boolean }) {
  const id = useId()
  const [day, setDay] = useState("")
  const add = () => {
    if (day && !value.includes(day) && value.length < MAX_DAYS_OFF) onChange([...value, day].sort())
    setDay("")
  }
  return (
    <Row label="Closed on" htmlFor={id}>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {value.map((d) => (
            <li key={d} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-2 py-0.5 text-xs">
              {formatDate(`${d}T12:00:00`)}
              {!disabled && (
                <button type="button" aria-label={`Remove ${formatDate(`${d}T12:00:00`)}`} onClick={() => onChange(value.filter((x) => x !== d))}>
                  <XIcon className="size-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-1.5">
        <Input id={id} type="date" className="h-8 min-w-0" value={day} onChange={(e) => setDay(e.target.value)} />
        <Button type="button" variant="outline" size="sm" disabled={!day} onClick={add}>
          Add
        </Button>
      </div>
    </Row>
  )
}

/** When people can book: own opening hours, or a Calendly page. */
export function AppointmentSettings({ value: c, onChange, disabled }: { value: AppointmentConfig; onChange: Change; disabled?: boolean }) {
  const ids = { provider: useId(), url: useId(), zone: useId(), zones: useId(), title: useId(), location: useId() }
  const set = (patch: Partial<AppointmentConfig>, key: string) => onChange({ ...c, ...patch }, key)
  const issue = appointmentIssue(c)

  return (
    <section aria-label="Appointment" className="flex flex-col gap-4">
      <Row label="Times come from" htmlFor={ids.provider}>
        <Select value={c.provider} onValueChange={(provider) => set({ provider: provider as AppointmentConfig["provider"] }, "provider")} disabled={disabled}>
          <SelectTrigger id={ids.provider} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(PROVIDERS).map(([id, label]) => (
              <SelectItem key={id} value={id}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
      {issue && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          {issue}
        </p>
      )}

      {c.provider === "calendly" ? (
        <Row label="Calendly link" htmlFor={ids.url} hint="Calendly keeps the appointments. People book on its page inside your form.">
          <Input
            id={ids.url}
            className="h-8"
            maxLength={500}
            placeholder="https://calendly.com/you/30min"
            value={c.calendlyUrl ?? ""}
            onChange={(e) => set({ calendlyUrl: e.target.value.trim() || undefined }, "calendlyUrl")}
          />
        </Row>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <NumberRow label="Length (minutes)" value={c.durationMin} min={5} max={720} onChange={(durationMin) => set({ durationMin }, "durationMin")} />
            <NumberRow label="Gap (minutes)" value={c.bufferMin} min={0} max={240} onChange={(bufferMin) => set({ bufferMin }, "bufferMin")} />
            <NumberRow label="People per time" value={c.capacity} min={1} max={500} onChange={(capacity) => set({ capacity }, "capacity")} />
            <NumberRow label="Notice (hours)" value={c.minNoticeHours} min={0} max={720} onChange={(minNoticeHours) => set({ minNoticeHours }, "minNoticeHours")} />
            <NumberRow label="Days ahead" value={c.maxDaysAhead} min={1} max={365} onChange={(maxDaysAhead) => set({ maxDaysAhead }, "maxDaysAhead")} />
          </div>
          <Row label="Opening hours">
            <OpeningHours value={c.weekly} disabled={disabled} onChange={(weekly) => set({ weekly }, "weekly")} />
          </Row>
          <Row label="Time zone of the opening hours" htmlFor={ids.zone} hint="People see the times in their own time zone.">
            <Input
              id={ids.zone}
              className="h-8"
              list={ids.zones}
              maxLength={64}
              aria-invalid={!isTimezone(c.timezone) || undefined}
              value={c.timezone}
              onChange={(e) => set({ timezone: e.target.value }, "timezone")}
            />
            <datalist id={ids.zones}>
              {Intl.supportedValuesOf("timeZone").map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </Row>
          <DaysOff value={c.daysOff} disabled={disabled} onChange={(daysOff) => set({ daysOff }, "daysOff")} />
          <Row label="Place" htmlFor={ids.location}>
            <Input
              id={ids.location}
              className="h-8"
              maxLength={300}
              placeholder="Address or meeting link"
              value={c.location ?? ""}
              onChange={(e) => set({ location: e.target.value || undefined }, "location")}
            />
          </Row>
          <Row label="Name in the calendar" htmlFor={ids.title} hint="To add bookings to your Google Calendar and hide times when you're busy, connect it under Integrations.">
            <Input
              id={ids.title}
              className="h-8"
              maxLength={200}
              placeholder="The form's title"
              value={c.title ?? ""}
              onChange={(e) => set({ title: e.target.value || undefined }, "title")}
            />
          </Row>
        </>
      )}
    </section>
  )
}
