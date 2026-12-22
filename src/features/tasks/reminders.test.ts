import { describe, expect, it } from "vitest"
import { fromLocalInput, remindAtFor, reminderOf, toLocalInput } from "./reminders"

const DUE = "2026-05-04T09:30:00.000Z"

describe("task reminders", () => {
  it("goes from a choice to a time and back", () => {
    for (const id of ["0", "60", "1440", "10080"] as const) expect(reminderOf(DUE, remindAtFor(id, DUE, null))).toBe(id)
    expect(remindAtFor("60", DUE, null)).toBe("2026-05-04T08:30:00.000Z")
    expect(remindAtFor("none", DUE, null)).toBeNull()
    expect(remindAtFor("60", null, null)).toBeNull()
  })
  it("keeps a time that none of the choices match", () => {
    const odd = "2026-05-04T09:17:00.000Z"
    expect(reminderOf(DUE, odd)).toBe("kept")
    expect(remindAtFor("kept", DUE, odd)).toBe(odd)
  })
  it("shows and reads times in the person's own time zone", () => {
    expect(fromLocalInput(toLocalInput(DUE))).toBe(DUE)
    expect(toLocalInput(null)).toBe("")
    expect(fromLocalInput("")).toBeNull()
  })
})
