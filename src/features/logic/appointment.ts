import type { AppointmentConfig } from "@/features/forms/types"

/** Copy of replyforms-server forms.appointment.ts, so problems show while editing instead of on publish. */

export function isTimezone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name })
    return true
  } catch {
    return false
  }
}

export const isCalendlyUrl = (url: string | undefined) => /^https:\/\/calendly\.com\/[\w-]+(\/[\w-]+)*\/?(\?\S*)?$/.test(url ?? "")
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

/** What stops an appointment question from being published; null = ready. */
export function appointmentIssue(config: AppointmentConfig): string | null {
  if (config.provider === "calendly") return isCalendlyUrl(config.calendlyUrl) ? null : "Paste your Calendly link, like https://calendly.com/you/30min"
  if (!isTimezone(config.timezone)) return "Choose a time zone"
  if (config.weekly.length === 0) return "Add at least one day with opening hours"
  if (config.weekly.some((w) => w.start >= w.end)) return "Opening hours must end after they start"
  if (config.weekly.every((w) => minutesOf(w.end) - minutesOf(w.start) < config.durationMin)) return "The opening hours are shorter than one appointment"
  return null
}

/** "Tue, 12 Jan 2027, 14:00 (Europe/London)" */
export function appointmentText(value: Record<string, unknown>): string {
  if (typeof value.start !== "string") return value.calendly ? "Booked with Calendly" : ""
  const timeZone = typeof value.timezone === "string" && isTimezone(value.timezone) ? value.timezone : "UTC"
  const text = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value.start))
  return `${text} (${timeZone})`
}

/** Half an hour on weekdays, in the time zone of whoever adds the question. */
export const newAppointment = (): AppointmentConfig => ({
  provider: "own",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  durationMin: 30,
  bufferMin: 0,
  minNoticeHours: 4,
  maxDaysAhead: 30,
  capacity: 1,
  weekly: [1, 2, 3, 4, 5].map((day) => ({ day, start: "09:00", end: "17:00" })),
  daysOff: [],
})
