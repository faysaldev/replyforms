import type { PublicForm } from "@/lib/api/server"

export type Tracking = PublicForm["settings"]["tracking"]

/** What the two services put on `window`. */
interface Tags {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
  fbq?: MetaQueue
  _fbq?: MetaQueue
  /** Set when a Tag Manager container was loaded. */
  ffTagManager?: boolean
}
type MetaQueue = ((...args: unknown[]) => void) & { queue: unknown[]; loaded: boolean; version: string; push: MetaQueue; callMethod?: (...args: unknown[]) => void }

const tags = () => window as unknown as Tags

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return
  document.head.appendChild(Object.assign(document.createElement("script"), { src, async: true }))
}

/** The address without its values: links can carry answers (?email=…). Campaign tags stay. */
function cleanAddress() {
  const url = new URL(window.location.href)
  for (const key of [...url.searchParams.keys()]) if (!key.startsWith("utm_")) url.searchParams.delete(key)
  url.hash = ""
  return url.href
}

function loadGoogleAnalytics(id: string) {
  const w = tags()
  if (w.gtag) return
  const layer = (w.dataLayer ??= [])
  // gtag reads the `arguments` object itself; an array would be ignored.
  w.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments)
  }
  w.gtag("js", new Date())
  w.gtag("config", id, { page_location: cleanAddress() })
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`)
}

function loadMetaPixel(id: string) {
  const w = tags()
  if (w.fbq) return
  const fbq = ((...args: unknown[]) => void (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args))) as MetaQueue
  Object.assign(fbq, { queue: [], loaded: true, version: "2.0", push: fbq })
  w.fbq = w._fbq = fbq
  fbq("set", "autoConfig", false, id) // or it would read clicks and form fields by itself
  fbq("init", id)
  fbq("track", "PageView")
  addScript("https://connect.facebook.net/en_US/fbevents.js")
}

function loadTagManager(id: string) {
  const w = tags()
  if (w.ffTagManager) return
  w.ffTagManager = true
  ;(w.dataLayer ??= []).push({ "gtm.start": Date.now(), event: "gtm.js" })
  addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`)
}

/**
 * Loads the form owner's own tags. Only by id: forms can't run anyone's scripts. A Tag Manager
 * container can hold any script, so it stays off the domain the app and other people's forms use.
 */
export function loadTags({ googleAnalyticsId, metaPixelId, googleTagManagerId }: Tracking, ownDomain = false) {
  if (googleTagManagerId && ownDomain) loadTagManager(googleTagManagerId)
  if (googleAnalyticsId) loadGoogleAnalytics(googleAnalyticsId)
  if (metaPixelId) loadMetaPixel(metaPixelId)
}

/** Counts a response as a conversion. False when no tags are loaded. */
export function trackResponse(formTitle: string): boolean {
  const { gtag, fbq, ffTagManager, dataLayer } = tags()
  gtag?.("event", "generate_lead", { form_name: formTitle })
  fbq?.("track", "Lead", { content_name: formTitle })
  if (ffTagManager) dataLayer?.push({ event: "form_submitted", form_name: formTitle })
  return Boolean(gtag ?? fbq ?? ffTagManager)
}
