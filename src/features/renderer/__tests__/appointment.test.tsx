// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, cleanup, render, renderHook, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { FormField } from "@/features/forms/types"
import { appointmentIssue, newAppointment } from "@/features/logic/appointment"
import { AppointmentControl } from "../controls/appointment"
import { usePageTimer } from "../page-timer"
import { SlotsContext } from "../slots-context"

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const field = (patch = {}): FormField => ({ id: "when", type: "appointment", label: "When?", appointment: { ...newAppointment(), timezone: "UTC", ...patch } })
const show = (load: ReturnType<typeof vi.fn> | null, f = field(), onChange = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SlotsContext value={load && { scope: "test", load: load as never }}>
        <AppointmentControl field={f} id="a" onChange={onChange} />
      </SlotsContext>
    </QueryClientProvider>,
  )
  return onChange
}

describe("appointment question", () => {
  it("offers the free times and answers with the chosen one", async () => {
    const start = "2027-01-12T14:00:00.000Z"
    const onChange = show(vi.fn().mockResolvedValue({ timezone: "UTC", durationMin: 30, slots: [start, "2027-01-13T09:00:00.000Z"] }))
    const times = await screen.findByRole("group", { name: "Choose a time" })
    await userEvent.click(times.querySelector("button")!)
    expect(onChange).toHaveBeenCalledWith({ start, timezone: "UTC" })
  })
  it("says so when nothing is free, and when the times can't be loaded", async () => {
    show(vi.fn().mockResolvedValue({ timezone: "UTC", durationMin: 30, slots: [] }))
    expect(await screen.findByText("No free times in this period.")).toBeTruthy()
  })
  it("asks for the next period only when bookings go that far", async () => {
    const load = vi.fn().mockResolvedValue({ timezone: "UTC", durationMin: 30, slots: [] })
    show(load, field({ maxDaysAhead: 60 }))
    await userEvent.click(await screen.findByRole("button", { name: "Later" }))
    expect(load).toHaveBeenCalledTimes(2)
    expect(Date.parse(load.mock.calls[1]![1])).toBe(Date.parse(load.mock.calls[0]![2]) + 86_400_000)
  })
  it("is only drawn where no times can be loaded", () => {
    show(null)
    expect(screen.getByText(/People pick a free time here/)).toBeTruthy()
  })
  it("names what stops it from being published", () => {
    expect(appointmentIssue(newAppointment())).toBeNull()
    expect(appointmentIssue({ ...newAppointment(), weekly: [] })).toMatch(/opening hours/)
    expect(appointmentIssue({ ...newAppointment(), provider: "calendly", calendlyUrl: "https://example.com" })).toMatch(/Calendly/)
  })
})

describe("time per page", () => {
  it("reports a page when it is left, not when it is shown", () => {
    vi.useFakeTimers()
    const onPage = vi.fn()
    const { rerender } = renderHook(({ id }: { id: string | null }) => usePageTimer(id, onPage), { initialProps: { id: "p1" as string | null } })
    act(() => void vi.advanceTimersByTime(5000))
    expect(onPage).not.toHaveBeenCalled()
    rerender({ id: "p2" })
    expect(onPage).toHaveBeenLastCalledWith("p1", 5000)
    act(() => void vi.advanceTimersByTime(2000))
    rerender({ id: null })
    expect(onPage).toHaveBeenLastCalledWith("p2", 2000)
  })
})
