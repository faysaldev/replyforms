const dateFmt = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" })
const relFmt = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))

/** "in 6 days", "yesterday"… */
export function formatRelative(iso: string) {
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000)
  if (Math.abs(days) >= 1) return relFmt.format(days, "day")
  const hours = Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000)
  return relFmt.format(hours, "hour")
}
