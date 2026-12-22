const dateFmt = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" })
const relFmt = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
]

/** "just now", "5 minutes ago", "in 6 days", "yesterday"… (largest unit that fits). */
export function formatRelative(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  if (Math.abs(seconds) < 45) return "just now"
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relFmt.format(Math.round(seconds / size), unit)
  }
  return relFmt.format(Math.round(seconds / 60), "minute")
}

/** "Today", "Yesterday", then the date. */
export function formatDay(iso: string) {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const day = new Date(iso)
  const ago = Math.round((start(new Date()) - start(day)) / 86_400_000)
  return ago === 0 ? "Today" : ago === 1 ? "Yesterday" : dateFmt.format(day)
}

const dateTimeFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" })
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso))
