/** Minutes before the due time. */
export const REMINDERS = [
  { id: "none", label: "No reminder", minutes: null },
  { id: "0", label: "When it is due", minutes: 0 },
  { id: "60", label: "1 hour before", minutes: 60 },
  { id: "1440", label: "1 day before", minutes: 1440 },
  { id: "10080", label: "1 week before", minutes: 10_080 },
] as const
export type ReminderId = (typeof REMINDERS)[number]["id"] | "kept"

/** What to show for a stored task; "kept" = a time none of the choices match. */
export function reminderOf(dueAt: string | null, remindAt: string | null): ReminderId {
  if (!remindAt) return "none"
  const minutes = dueAt ? (new Date(dueAt).getTime() - new Date(remindAt).getTime()) / 60_000 : null
  return REMINDERS.find((r) => r.minutes !== null && r.minutes === minutes)?.id ?? "kept"
}

export function remindAtFor(id: ReminderId, dueAt: string | null, kept: string | null): string | null {
  if (id === "kept") return kept
  const minutes = REMINDERS.find((r) => r.id === id)?.minutes ?? null
  return dueAt && minutes !== null ? new Date(new Date(dueAt).getTime() - minutes * 60_000).toISOString() : null
}

/** An ISO time as the text a datetime-local box takes, in this person's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
export const fromLocalInput = (text: string): string | null => (text ? new Date(text).toISOString() : null)
