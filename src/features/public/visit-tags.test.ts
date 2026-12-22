// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Tracking } from "./visit-tags"

const w = window as unknown as { dataLayer?: IArguments[]; gtag?: unknown; fbq?: { queue: unknown[][] }; _fbq?: unknown; ffTagManager?: boolean }
const scripts = () => [...document.head.querySelectorAll("script")].map((s) => new URL(s.src).host)
let tags: typeof import("./visit-tags")

beforeEach(async () => {
  vi.resetModules()
  tags = await import("./visit-tags")
  window.history.replaceState(null, "", "/f/abc?email=ann@example.com&utm_source=news#part")
})
afterEach(() => {
  document.head.innerHTML = ""
  for (const key of ["dataLayer", "gtag", "fbq", "_fbq", "ffTagManager"] as const) delete w[key]
})
const ids = (patch: Partial<Tracking>): Tracking => ({ googleAnalyticsId: null, metaPixelId: null, googleTagManagerId: null, askConsent: true, ...patch })

describe("visit counters", () => {
  it("loads nothing without an id, and counts nothing", () => {
    tags.loadTags(ids({}))
    expect(scripts()).toEqual([])
    expect(tags.trackResponse("Form")).toBe(false)
  })
  it("keeps answers in the link away from Google Analytics", () => {
    tags.loadTags(ids({ googleAnalyticsId: "G-TEST1234" }))
    const config = [...w.dataLayer!].map((a) => [...a]).find((a) => a[0] === "config")!
    expect(config[1]).toBe("G-TEST1234")
    expect((config[2] as { page_location: string }).page_location).toMatch(/\/f\/abc\?utm_source=news$/)
    expect(scripts()).toEqual(["www.googletagmanager.com"])
  })
  it("stops the pixel from reading the form by itself, before it starts", () => {
    tags.loadTags(ids({ metaPixelId: "123456789" }))
    expect(w.fbq!.queue.map((c) => c[0])).toEqual(["set", "init", "track"])
    expect(w.fbq!.queue[0]).toEqual(["set", "autoConfig", false, "123456789"])
  })
  it("runs Tag Manager only on the customer's own domain", () => {
    tags.loadTags(ids({ googleTagManagerId: "GTM-TEST12" }))
    expect(scripts()).toEqual([])
    expect(tags.trackResponse("Form")).toBe(false)
    tags.loadTags(ids({ googleTagManagerId: "GTM-TEST12" }), true)
    expect(scripts()).toEqual(["www.googletagmanager.com"])
    expect(tags.trackResponse("Form")).toBe(true)
    expect(w.dataLayer!.at(-1)).toEqual({ event: "form_submitted", form_name: "Form" })
  })
  it("counts a response once per service", () => {
    tags.loadTags(ids({ googleAnalyticsId: "G-TEST1234", metaPixelId: "123456789" }))
    expect(tags.trackResponse("Form")).toBe(true)
    expect([...w.dataLayer!].filter((a) => a[1] === "generate_lead")).toHaveLength(1)
    expect(w.fbq!.queue.filter((c) => c[1] === "Lead")).toHaveLength(1)
  })
})
